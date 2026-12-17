export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b) => a-b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid-1] + sorted[mid]) / 2;
}

export function sampleStdDev(values) {
  if (values.length < 2) return null;
  const mean = values.reduce((sum,v) => sum+v,0) / values.length;
  return Math.sqrt(values.reduce((sum,v) => sum+(v-mean)**2,0)/(values.length-1));
}

export function cvPercent(values) {
  if (values.length < 2) return null;
  const mean = values.reduce((sum,v) => sum+v,0) / values.length;
  const sd = sampleStdDev(values);
  return sd === null || mean === 0 ? null : sd / Math.abs(mean) * 100;
}
