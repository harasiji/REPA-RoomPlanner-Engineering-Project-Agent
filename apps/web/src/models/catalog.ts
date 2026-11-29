export interface ModelDescriptor {
  id: string;
  task: "segmentation" | "depth" | "rooms";
  url: string;
  sha256: string;
  dataSha256?: string;
  license: string;
  opset: number;
  input: string;
  output: string;
}

// Зеркало манифестов models/catalog/<task>/<name>/<version>/manifest.json.
// При изменении весов обновляются и манифест, и этот список.
export const MODEL_CATALOG: ModelDescriptor[] = [
  {
    id: "yolo11n-seg",
    task: "segmentation",
    url: "/models/segmentation/yolo11n-seg/0.1.0/model.onnx",
    sha256: "dcbabbdc3d9ef9d52d0fd0178d2fcc9558a18d59257001da4c474e841385203b",
    license: "AGPL-3.0",
    opset: 19,
    input: "float32 [batch,3,640,640]",
    output: "детекты + маски-прототипы",
  },
  {
    id: "depth-anything-v2-small",
    task: "depth",
    url: "/models/depth/depth-anything-v2-small/0.1.0/model.onnx",
    sha256: "345f249eda90f33e0548890f2fe1e89662c1dbb5a8b7c10a50492558f65e85a3",
    dataSha256: "c4fba31e921953367d8c5348b92296b2bf41f9cef9745ffaca01e2b1653e6d08",
    license: "Apache-2.0",
    opset: 21,
    input: "float32 [batch,3,height,width]",
    output: "относительная глубина [batch,height,width]",
  },
  {
    id: "room-size-arkit",
    task: "rooms",
    url: "/models/rooms/room-size-arkit/0.1.0/model.onnx",
    sha256: "2401c783109a0f9f6359e049f99177414eccf85f3a4f8bb57bf3f525a7320837",
    license: "Apple Dataset License",
    opset: 13,
    input: "image float32 [1,3,128,128], depth float32 [1,1,128,128]",
    output: "dimensionsMm float32 [1,3]",
  },
];
