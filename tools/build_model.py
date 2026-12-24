"""Downloads the recognition model and turns it into the small file the browser runs.

    pip install -r tools/requirements.txt
    python tools/build_model.py

The weights are not part of this repository. They come from the FungiTastic authors
and are licensed CC BY-NC 4.0: free to use with credit, but not commercially.
"""
import hashlib, io, json, pathlib, urllib.request

import numpy as np
import onnx
import timm
import torch
from onnx import TensorProto, helper, numpy_helper

REPO = "BVRA/tf_efficientnetv2_b3.in1k_ft_fungitastic_384"
REV = "91ea5f5eb09dea6a83d932a64ce980ea3e2e7ef9"
SHA256 = "b100f333066aaafdf1d51f945b9db5c436eb6de793b695f20794e988db32c18c"
ARCH, SIZE, MEAN, STD = "tf_efficientnetv2_b3", 384, [0.5] * 3, [0.5] * 3
HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / "public" / "model"


def weights():
    cache = HERE / "weights.bin"
    if not cache.exists():
        url = f"https://huggingface.co/{REPO}/resolve/{REV}/pytorch_model.bin"
        print("Downloading", url)
        cache.write_bytes(urllib.request.urlopen(url).read())
    data = cache.read_bytes()
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise SystemExit("The downloaded weights are not the expected file. Delete tools/weights.bin and retry.")
    return torch.load(io.BytesIO(data), map_location="cpu", weights_only=True)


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


def main():
    labels = json.loads((HERE / "labels.json").read_text())
    net = timm.create_model(ARCH, num_classes=len(labels), pretrained=False)
    net.load_state_dict(weights())
    net.eval()
    buf = io.BytesIO()
    torch.onnx.export(net, torch.zeros(1, 3, SIZE, SIZE), buf, opset_version=17, dynamo=False,
                      input_names=["image"], output_names=["scores"])
    model = onnx.load_from_string(buf.getvalue())
    shrink(model)
    onnx.checker.check_model(model)
    data = model.SerializeToString()
    OUT.mkdir(parents=True, exist_ok=True)
    # The name carries a hash, so browsers fetch a changed model again.
    name = f"pilzner-{hashlib.sha256(data).hexdigest()[:8]}.onnx"
    for old in OUT.glob("*.onnx"):
        old.unlink()
    (OUT / name).write_bytes(data)
    (OUT / "model.json").write_text(json.dumps(
        {"file": name, "bytes": len(data), "size": SIZE, "mean": MEAN, "std": STD, "source": REPO,
         "license": "CC BY-NC 4.0", "labels": labels}, ensure_ascii=False))
    print(f"Wrote {name}, {len(data) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
