import { CALF, STRAPS, bakeStrap, runG } from './strap-surfaces.mjs?v=38';

self.onmessage = ({ data: { key, lengths, includeLining } }) => {
  // The case fitting adjusts the buckle end before the first frame.
  CALF.L = lengths;
  const result = runG(bakeStrap(STRAPS[key], includeLining));
  const transfer = [];
  for (const group of [...result.fronts, ...result.backs]) {
    for (const name of Object.keys(group)) {
      const image = group[name].transferToImageBitmap();
      group[name] = image;
      transfer.push(image);
    }
  }
  self.postMessage(result, transfer);
};
