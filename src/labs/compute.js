const experimentComputations = Object.freeze({
  range: computePulse,
  compression: computePulse,
  velocity: computeVelocity,
  detection: computeDetection,
  angle: computeArray,
  beamforming: computeArray,
  fmcw: computeFmcw,
  pipeline: computePipeline
});

function compute(id, parameters, seed) {
  // Existing callers can use the complete processor as the default experiment.
  const runExperiment = Object.hasOwn(experimentComputations, id)
    ? experimentComputations[id] : computePipeline;
  return runExperiment(id, parameters, seed);
}
