// Synthetic clone-defining calls. A 1 records the alternate allele, a 0 the
// reference allele. A null in a specimen is an unobserved marker.
export const markers = ['M1', 'M2', 'M3'];

export const catalog = {
  A: [1, 1, 0],
  B: [1, 0, 1],
};

export const cases = [
  {
    id: '01',
    title: 'Double exposure',
    prompt: 'Both cells are cycling. Could they belong to one clone?',
    cells: [
      { id: 'C-07', rna: 'Cycling', reads: [1, 1, 0] },
      { id: 'C-18', rna: 'Cycling', reads: [1, 0, 1] },
    ],
    explanation: 'Both cells are cycling. At M2 and M3 their calls differ. C-07 matches clone A and C-18 matches clone B.',
  },
  {
    id: '02',
    title: 'Shift change',
    prompt: 'One cell is cycling. The other is resting. What do the markers say?',
    cells: [
      { id: 'C-12', rna: 'Cycling', reads: [1, 0, 1] },
      { id: 'C-34', rna: 'Resting', reads: [1, 0, 1] },
    ],
    explanation: 'C-12 and C-34 both match clone B at all three markers. Cells in the same clone can occupy different RNA states.',
  },
  {
    id: '03',
    title: 'After hours',
    prompt: 'There is one more pair on the slide. How far do the reads take you?',
    cells: [
      { id: 'C-21', rna: 'Resting', reads: [1, 1, 0] },
      { id: 'C-42', rna: 'Resting', reads: [1, null, null] },
    ],
    explanation: 'C-21 matches clone A. In C-42 only M1 was read, and both clones carry it. Reading M2 or M3 would settle the call.',
  },
];

export function candidates(cell) {
  return Object.keys(catalog).filter((clone) =>
    markers.every((_, index) => {
      const read = cell.reads[index];
      return read === null || read === catalog[clone][index];
    }),
  );
}

export function verdict(caseItem) {
  const [left, right] = caseItem.cells.map(candidates);
  if (left.length === 0 || right.length === 0) return 'unresolved';
  if (!left.some((clone) => right.includes(clone))) return 'different';
  if (left.length === 1 && right.length === 1) return 'same';
  return 'unresolved';
}
