import test from 'node:test';
import assert from 'node:assert/strict';
import { median, sampleStdDev, cvPercent } from '../lib/statistics.mjs';

test('Median handles odd and even samples', () => {
  assert.equal(median([3,1,2]),2);
  assert.equal(median([4,1,3,2]),2.5);
});

test('Sample standard deviation uses n-1', () => {
  assert.equal(sampleStdDev([1,2,3]),1);
});

test('Coefficient of variation is correct', () => {
  assert.equal(cvPercent([1,2,3]),50);
});

test('Missing and insufficient samples return null', () => {
  assert.equal(median([]),null);
  assert.equal(sampleStdDev([]),null);
  assert.equal(sampleStdDev([5]),null);
  assert.equal(cvPercent([0,0]),null);
});

test('Statistics do not modify input data', () => {
  const values=[3,1,2];
  median(values);
  sampleStdDev(values);
  cvPercent(values);
  assert.deepEqual(values,[3,1,2]);
});
