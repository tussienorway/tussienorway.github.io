import json
import math
import os
import subprocess
import sys
import tempfile

import pytest

if os.path.isdir("/tmp/ifc_pkgs") and "/tmp/ifc_pkgs" not in sys.path:
    sys.path.insert(0, "/tmp/ifc_pkgs")

try:
    import ifcopenshell
    import ifcopenshell.geom
    import ifcopenshell.validate
    HAS_IFCOPENSHELL = True
except ImportError:
    HAS_IFCOPENSHELL = False

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
IFC_ENGINE_JS = os.path.join(ROOT, "js", "ifc-engine.js")


def run_node_ifc(js_snippet: str) -> str:
    script = f"""
    const Ifc = require({json.dumps(IFC_ENGINE_JS)});
    {js_snippet}
    """
    proc = subprocess.run(
        ["node", "-e", script],
        capture_output=True,
        text=True,
        check=True,
    )
    return proc.stdout


@pytest.mark.parametrize("schema", ["IFC2X3", "IFC4"])
@pytest.mark.parametrize("roof", ["saltak", "pulttak", "flatt"])
def test_parametric_ifc_schema_and_3d_geometry(schema: str, roof: str):
    ifc_text = run_node_ifc(
        f"""
        const out = Ifc.generateModularBuildingIFC({{
          schema: {json.dumps(schema)},
          projectName: 'Pytest_Lindal_' + {json.dumps(roof)},
          moduleCount: 3,
          moduleWidth: 3.9,
          moduleLength: 10.2,
          floors: 2,
          roofType: {json.dumps(roof)},
          cladding: 'Malmfuru',
          rooms: [
            {{ name: 'Allrom / Kjøkken', area: 42, floor: 1 }},
            {{ name: 'Hovedsoverom', area: 16, floor: 2 }}
          ]
        }});
        process.stdout.write(out.ifcContent);
        """
    )

    assert f"FILE_SCHEMA(('{schema}'));" in ifc_text
    assert "IFCBUILDINGELEMENTPROXY(" not in ifc_text
    assert "IFCELEMENTASSEMBLY(" in ifc_text
    assert "IFCCLASSIFICATIONREFERENCE(" in ifc_text
    assert "IFCELEMENTQUANTITY(" in ifc_text

    if not HAS_IFCOPENSHELL:
        pytest.skip("ifcopenshell ikke installert i dette Python-miljøet")

    with tempfile.NamedTemporaryFile("w", suffix=".ifc", encoding="utf-8", delete=False) as tmp:
        tmp.write(ifc_text)
        tmp_path = tmp.name

    try:
        model = ifcopenshell.open(tmp_path)
        logger = ifcopenshell.validate.json_logger()
        ifcopenshell.validate.validate(model, logger, express_rules=True)
        assert logger.statements == [], f"EXPRESS valideringsfeil i {schema}/{roof}: {logger.statements}"

        # Sjekk at norske tegn (ø/æ/å) er kodet uten korrupsjon via \X2\
        wall_names = [w.Name for w in model.by_type("IfcWall")]
        assert any("Sør" in n for n in wall_names), f"Manglet norsk 'Sør' i veggnavn: {wall_names[:3]}"
        assert any("Øst" in n for n in wall_names), f"Manglet norsk 'Øst' i veggnavn: {wall_names}"

        # Sjekk 3D C++ triangulering på samtlige fysiske produkter med geometri
        geom_settings = ifcopenshell.geom.settings()
        triangulated_count = 0
        for prod in model.by_type("IfcProduct"):
            if prod.Representation is not None:
                shape = ifcopenshell.geom.create_shape(geom_settings, prod)
                verts = shape.geometry.verts
                faces = shape.geometry.faces
                # Trekantprisme (saltak) har 6 hjørner (18 floats) og 8 trekanter (24 indekser); bokser har 24 floats / 36 indekser
                assert len(verts) >= 18, f"For få hjørner på {prod}: {len(verts)}"
                assert len(faces) >= 24, f"For få flater på {prod}: {len(faces)}"
                assert all(math.isfinite(v) for v in verts)
                triangulated_count += 1

        # 1 såle + 6*(1 dekke + 3-4 vegger + 1 vindu) + 1 dør + 2 IfcSpace + 1 tak = 37 former
        assert triangulated_count == 37
    finally:
        os.remove(tmp_path)


@pytest.mark.parametrize("cad_preset", ["archicad", "revit"])
@pytest.mark.parametrize("target_schema", ["IFC2X3", "IFC4"])
def test_ai_ifc_cleaner_produces_zero_error_express_bim(cad_preset: str, target_schema: str):
    cleaned_ifc = run_node_ifc(
        f"""
        const raw = Ifc.generateSampleDirtyIFC({json.dumps(cad_preset)});
        const cleaned = Ifc.enhanceIFC(raw, {{ targetSchema: {json.dumps(target_schema)} }});
        if (!cleaned.valid) throw new Error(cleaned.error);
        process.stdout.write(cleaned.ifcContent);
        """
    )

    assert "IFCBUILDINGELEMENTPROXY(" not in cleaned_ifc
    assert "Pset_LindalGeoref" in cleaned_ifc

    if not HAS_IFCOPENSHELL:
        pytest.skip("ifcopenshell ikke installert i dette Python-miljøet")

    with tempfile.NamedTemporaryFile("w", suffix=".ifc", encoding="utf-8", delete=False) as tmp:
        tmp.write(cleaned_ifc)
        tmp_path = tmp.name

    try:
        model = ifcopenshell.open(tmp_path)
        logger = ifcopenshell.validate.json_logger()
        ifcopenshell.validate.validate(model, logger, express_rules=True)
        assert logger.statements == [], f"EXPRESS feil etter AI-vask ({cad_preset}->{target_schema}): {logger.statements}"

        assert len(model.by_type("IfcBuildingElementProxy")) == 0
        assert len(model.by_type("IfcWall")) == 3
        assert len(model.by_type("IfcSlab")) == 2
        assert len(model.by_type("IfcRoof")) == 1
        assert len(model.by_type("IfcWindow")) == 1
        assert len(model.by_type("IfcDoor")) == 1
        assert len(model.by_type("IfcClassificationReference")) >= 5

        geom_settings = ifcopenshell.geom.settings()
        for elem in model.by_type("IfcBuildingElement"):
            shape = ifcopenshell.geom.create_shape(geom_settings, elem)
            assert len(shape.geometry.verts) > 0
            assert len(shape.geometry.faces) > 0
    finally:
        os.remove(tmp_path)
