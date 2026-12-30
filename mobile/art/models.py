"""Prepares the three models that travel inside the Android app, for phones where Play services has none yet.

Both come from MediaPipe (Apache 2.0). The person model uses one operation of its own, `Convolution2DTransposeBias`:
here it becomes the standard TRANSPOSE_CONV, which does the same sums, so the plain LiteRT runtime can run it.

  pip install ai-edge-litert numpy
  python art/models.py <folder with the .tflite files> <output folder>
"""
import pathlib
import shutil
import sys
import zipfile

import flatbuffers
import numpy as np
from ai_edge_litert import schema_py_generated as S
from ai_edge_litert.interpreter import Interpreter


def standard(data: bytes) -> bytes:
    model = S.ModelT.InitFromObj(S.Model.GetRootAsModel(data, 0))
    [graph] = model.subgraphs
    for op in graph.operators:
        code = model.operatorCodes[op.opcodeIndex]
        if code.customCode != b'Convolution2DTransposeBias':
            continue
        [picture, weights, bias] = op.inputs
        [padding, stride_w, stride_h] = np.frombuffer(bytes(op.customOptions), '<i4')
        size = S.BufferT()
        size.data = np.frombuffer(np.array(graph.tensors[op.outputs[0]].shape, '<i4').tobytes(), np.uint8)
        model.buffers.append(size)
        shape = S.TensorT()
        shape.name, shape.shape, shape.type, shape.buffer = b'segment/size', [4], S.TensorType.INT32, len(model.buffers) - 1
        graph.tensors.append(shape)
        code.builtinCode = code.deprecatedBuiltinCode = S.BuiltinOperator.TRANSPOSE_CONV
        code.customCode, code.version = None, 3
        options = S.TransposeConvOptionsT()
        # MediaPipe counts 1 as "same" and 2 as "valid"; TFLite starts from 0.
        options.padding, options.strideW, options.strideH = int(padding) - 1, int(stride_w), int(stride_h)
        op.inputs = [len(graph.tensors) - 1, weights, picture, bias]
        op.builtinOptionsType, op.builtinOptions, op.customOptions = S.BuiltinOptions.TransposeConvOptions, options, None
    builder = flatbuffers.Builder(len(data))
    builder.Finish(model.Pack(builder), b'TFL3')
    return bytes(builder.Output())


def answers(data: bytes, picture: np.ndarray) -> np.ndarray:
    run = Interpreter(model_content=data)
    run.allocate_tensors()
    run.set_tensor(run.get_input_details()[0]['index'], picture)
    run.invoke()
    return run.get_tensor(run.get_output_details()[0]['index'])


source, out = map(pathlib.Path, sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)
before = (source / 'selfie_segmenter.tflite').read_bytes()
after = standard(before)
noise = np.random.default_rng(1).random((1, 256, 256, 3), np.float32)
assert np.abs(answers(before, noise) - answers(after, noise)).max() < 1e-3
(out / 'person.tflite').write_bytes(after)
shutil.copy(source / 'magic_touch.tflite', out / 'touch.tflite')
# A .task file is a zip. Its first model looks for people in a scene: a cut out person needs only the second.
with zipfile.ZipFile(source / 'pose_landmarker_lite.task') as task:
    (out / 'joints.tflite').write_bytes(task.read('pose_landmarks_detector.tflite'))
