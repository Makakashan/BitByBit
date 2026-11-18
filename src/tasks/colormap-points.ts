// Nodes of the three mapping functions read from the task 9 diagram.
type Points = readonly (readonly [number, number])[];

export const MAP_R: Points = [[0, 0], [31, 0], [95, 255], [159, 255], [223, 0], [255, 0]];
export const MAP_G: Points = [[0, 0], [95, 0], [159, 255], [223, 255], [255, 128]];
export const MAP_B: Points = [[0, 128], [31, 255], [95, 255], [159, 0], [255, 0]];
