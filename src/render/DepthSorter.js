/**
 * Zero-allocation feet-based Y-sorting queue for 2.5D depth rendering.
 */
export class DepthSorter {
  constructor(initialCapacity = 64) {
    this._pool = [];
    this._count = 0;
    for (let i = 0; i < initialCapacity; i++) {
      this._pool.push({ sortY: 0, type: 0, item: null });
    }
  }

  clear() {
    this._count = 0;
  }

  push(sortY, type, item) {
    if (this._count >= this._pool.length) {
      this._pool.push({ sortY: 0, type: 0, item: null });
    }
    const slot = this._pool[this._count++];
    slot.sortY = sortY;
    slot.type = type;
    slot.item = item;
  }

  /**
   * Insertion sort on active slice (nearly sorted across frames, zero GC).
   */
  sortAndDraw(drawCallback) {
    const n = this._count;
    const arr = this._pool;
    for (let i = 1; i < n; i++) {
      const key = arr[i];
      const keyY = key.sortY;
      let j = i - 1;
      while (j >= 0 && arr[j].sortY > keyY) {
        arr[j + 1] = arr[j];
        j--;
      }
      arr[j + 1] = key;
    }

    for (let i = 0; i < n; i++) {
      drawCallback(arr[i].type, arr[i].item);
    }
  }
}
