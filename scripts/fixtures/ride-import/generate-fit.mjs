import {writeFile} from 'node:fs/promises';
import {FitBaseType, FitEncoder} from 'fit-file-parser/encoder';

const field = (number, size, baseType, value) => ({number, size, baseType, value});
const at = second => FitEncoder.toFitTimestamp(new Date(`2026-01-10T00:00:${String(second).padStart(2, '0')}Z`));
const semicircles = degrees => Math.round(degrees * 2 ** 31 / 180);
const encoder = new FitEncoder();
encoder.writeMessage(0, [field(0, 1, FitBaseType.Enum, 4), field(1, 2, FitBaseType.Uint16, 1)]);
for (const [index, second] of [0, 10, 20, 30].entries()) {
  encoder.writeMessage(20, [
    field(253, 4, FitBaseType.Uint32, at(second)),
    field(0, 4, FitBaseType.Sint32, semicircles(43.1 + index * 0.001)),
    field(1, 4, FitBaseType.Sint32, semicircles(142.4 + index * 0.001)),
    field(2, 2, FitBaseType.Uint16, Math.round((850.5 + index * 10 + 500) * 5)),
    field(3, 1, FitBaseType.Uint8, 118 + index),
    field(5, 4, FitBaseType.Uint32, index * 13000),
    field(6, 2, FitBaseType.Uint16, 2500)
  ]);
  if (index === 1) encoder.writeMessage(21, [field(253, 4, FitBaseType.Uint32, at(second)), field(0, 1, FitBaseType.Enum, 0), field(1, 1, FitBaseType.Enum, 1)]);
}
await writeFile('scripts/fixtures/ride-import/ride-sample.fit', encoder.close());
