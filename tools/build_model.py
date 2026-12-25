"""Downloads the three recognition models and turns them into the small files the browser runs.

    pip install -r tools/requirements.txt
    python tools/build_model.py

The weights are not part of this repository. Two come from the FungiTastic authors and are
licensed CC BY-NC 4.0: free to use with credit, but not commercially. The third is by Paul
Bauriegel, trained on the same photos (CC BY-NC-SA 4.0) and derived from Meta's DINOv3.
A copy of the DINOv3 license has to travel with it, so it is written next to the models.
"""
import hashlib, io, json, pathlib, shutil, urllib.request

import numpy as np
import onnx
import timm
import torch
from onnx import TensorProto, helper, numpy_helper

HALF = ([0.5] * 3, [0.5] * 3)
IMAGENET = ([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
# crops: how much of each side the model sees, once per entry. The answers are averaged.
MODELS = [
    {"arch": "tf_efficientnetv2_b3", "repo": "BVRA/tf_efficientnetv2_b3.in1k_ft_fungitastic_384", "file": "pytorch_model.bin",
     "rev": "91ea5f5eb09dea6a83d932a64ce980ea3e2e7ef9", "norm": HALF, "crops": [1, 0.85], "license": "CC BY-NC 4.0",
     "sha256": "b100f333066aaafdf1d51f945b9db5c436eb6de793b695f20794e988db32c18c"},
    {"arch": "tf_efficientnet_b3", "repo": "BVRA/tf_efficientnet_b3.in1k_ft_fungitastic_384", "file": "pytorch_model.bin",
     "rev": "3e82c29331f1650067af5c3955e7892729abb3a7", "norm": HALF, "crops": [1, 0.85], "license": "CC BY-NC 4.0",
     "sha256": "bcc47f721b5d4ccb0d2a4884cb02d196235f56d81d3dc3f99af1b68ddcede33d"},
    {"arch": "vit_small_patch16_dinov3", "repo": "paulbauriegel/fungitastic-dinov3-vits16-384", "file": "best.pt",
     "rev": "4043bd34b3704e4bd0b10c5ca1b150ffe1ee39ca", "norm": IMAGENET, "crops": [1], "license": "DINOv3 License",
     "sha256": "0a1cc4ecc83b08e40794cd50a7cd9d5571fcc78355461e7ac9e8d4834250ee6b", "order": "labels-dinov3.json"},
]
SIZE = 384
HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / "public" / "model"


def weights(m):
    cache = HERE / f"weights-{m['arch']}.bin"
    if not cache.exists():
        url = f"https://huggingface.co/{m['repo']}/resolve/{m['rev']}/{m['file']}"
        print("Downloading", url)
        cache.write_bytes(urllib.request.urlopen(url).read())
    data = cache.read_bytes()
    if hashlib.sha256(data).hexdigest() != m["sha256"]:
        raise SystemExit(f"The downloaded weights are not the expected file. Delete {cache} and retry.")
    return torch.load(io.BytesIO(data), map_location="cpu", weights_only=True)


def reorder(state, order, classes):
    """Puts the outputs of a model into the order of labels.json. Species it does not know never win."""
    weight, bias = state["head.weight"], state["head.bias"]
    state["head.weight"] = torch.zeros(classes, weight.shape[1])
    state["head.bias"] = torch.full((classes,), -100.0)
    state["head.weight"][order], state["head.bias"][order] = weight, bias


def shrink(model):
    """Stores large weights as 8-bit numbers with one scale per output channel (a quarter of the size)."""
    keep, extra, nodes = [], [], []
    for t in model.graph.initializer:
        w = numpy_helper.to_array(t)
        if w.dtype != np.float32 or w.ndim < 2 or w.size < 2000:
            keep.append(t)
            continue
        scale = np.maximum(np.abs(w.reshape(len(w), -1)).max(1), 1e-8).astype(np.float32) / 127
        q = np.round(w / scale.reshape(-1, *[1] * (w.ndim - 1))).astype(np.int8)
        extra += [numpy_helper.from_array(q, t.name + "_q"), numpy_helper.from_array(scale, t.name + "_s"),
                  helper.make_tensor(t.name + "_z", TensorProto.INT8, [len(w)], [0] * len(w))]
        nodes.append(helper.make_node("DequantizeLinear", [t.name + "_q", t.name + "_s", t.name + "_z"], [t.name], axis=0))
    old = list(model.graph.node)
    del model.graph.initializer[:], model.graph.node[:]
    model.graph.initializer.extend(keep + extra)
    model.graph.node.extend(nodes + old)


def convert(m, classes):
    state = weights(m)
    if "order" in m:
        state = state["model_state"]
        reorder(state, json.loads((HERE / m["order"]).read_text()), classes)
        net = timm.create_model(m["arch"], num_classes=classes, pretrained=False, img_size=SIZE)
    else:
        net = timm.create_model(m["arch"], num_classes=classes, pretrained=False)
    net.load_state_dict(state)
    net.eval()
    for layer in net.modules():
        if hasattr(layer, "fused_attn"):  # the exporter cannot handle the faster variant
            layer.fused_attn = False
    buf = io.BytesIO()
    torch.onnx.export(net, torch.zeros(1, 3, SIZE, SIZE), buf, opset_version=17, dynamo=False,
                      input_names=["image"], output_names=["scores"])
    model = onnx.load_from_string(buf.getvalue())
    shrink(model)
    onnx.checker.check_model(model)
    return model.SerializeToString()


def main():
    labels = json.loads((HERE / "labels.json").read_text())
    months = json.loads((HERE / "months.json").read_text())
    files = [convert(m, len(labels)) for m in MODELS]
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.onnx"):
        old.unlink()
    models = []
    for data, m in zip(files, MODELS):
        # The name carries a hash, so browsers fetch a changed model again.
        name = f"pilzner-{hashlib.sha256(data).hexdigest()[:8]}.onnx"
        (OUT / name).write_bytes(data)
        models.append({"file": name, "bytes": len(data), "source": m["repo"], "license": m["license"],
                       "mean": m["norm"][0], "std": m["norm"][1], "crops": m["crops"]})
        print(f"Wrote {name}, {len(data) / 1e6:.1f} MB")
    shutil.copy(HERE / "LICENSE-DINOv3.md", OUT)
    # months[m][i]: how much more often species i is found in month m than usual, in percent
    (OUT / "model.json").write_text(json.dumps(
        {"models": models, "size": SIZE,
         "labels": labels, "months": months}, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
