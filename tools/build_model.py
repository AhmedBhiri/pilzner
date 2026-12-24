"""Downloads the two recognition models and turns them into the small files the browser runs.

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

# Architecture, Hugging Face repository, revision and SHA-256 of the weights
MODELS = [
    ("tf_efficientnetv2_b3", "BVRA/tf_efficientnetv2_b3.in1k_ft_fungitastic_384",
     "91ea5f5eb09dea6a83d932a64ce980ea3e2e7ef9", "b100f333066aaafdf1d51f945b9db5c436eb6de793b695f20794e988db32c18c"),
    ("tf_efficientnet_b3", "BVRA/tf_efficientnet_b3.in1k_ft_fungitastic_384",
     "3e82c29331f1650067af5c3955e7892729abb3a7", "bcc47f721b5d4ccb0d2a4884cb02d196235f56d81d3dc3f99af1b68ddcede33d"),
]
SIZE, MEAN, STD = 384, [0.5] * 3, [0.5] * 3
HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / "public" / "model"


def weights(arch, repo, rev, sha256):
    cache = HERE / f"weights-{arch}.bin"
    if not cache.exists():
        url = f"https://huggingface.co/{repo}/resolve/{rev}/pytorch_model.bin"
        print("Downloading", url)
        cache.write_bytes(urllib.request.urlopen(url).read())
    data = cache.read_bytes()
    if hashlib.sha256(data).hexdigest() != sha256:
        raise SystemExit(f"The downloaded weights are not the expected file. Delete {cache} and retry.")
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


def convert(arch, repo, rev, sha256, classes):
    net = timm.create_model(arch, num_classes=classes, pretrained=False)
    net.load_state_dict(weights(arch, repo, rev, sha256))
    net.eval()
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
    files = [convert(*m, len(labels)) for m in MODELS]
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.onnx"):
        old.unlink()
    models = []
    for data, (_, repo, _, _) in zip(files, MODELS):
        # The name carries a hash, so browsers fetch a changed model again.
        name = f"pilzner-{hashlib.sha256(data).hexdigest()[:8]}.onnx"
        (OUT / name).write_bytes(data)
        models.append({"file": name, "bytes": len(data), "source": repo})
        print(f"Wrote {name}, {len(data) / 1e6:.1f} MB")
    # months[m][i]: how much more often species i is found in month m than usual, in percent
    (OUT / "model.json").write_text(json.dumps(
        {"models": models, "size": SIZE, "mean": MEAN, "std": STD, "license": "CC BY-NC 4.0",
         "labels": labels, "months": months}, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    main()
