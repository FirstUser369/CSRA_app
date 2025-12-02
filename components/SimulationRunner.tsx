
import React, { useState } from 'react';
import { DistributionShape, SimulationConfig } from '../types';

interface SimulationRunnerProps {
  onRunSimulation: (config: SimulationConfig) => void;
  isLoading: boolean;
}

const SimulationRunner: React.FC<SimulationRunnerProps> = ({ onRunSimulation, isLoading }) => {
  const [iterations, setIterations] = useState(10000);
  const [seed, setSeed] = useState(12345);
  const [distributionShape, setDistributionShape] = useState<DistributionShape>(DistributionShape.PERT);
  const [gamma, setGamma] = useState(4.0);

  const handleRunClick = () => {
    const config: SimulationConfig = { iterations, seed, distributionShape };
    if (distributionShape === DistributionShape.BETA_GENERAL) {
        config.gamma = gamma;
    }
    onRunSimulation(config);
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">Monte Carlo Simulation</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div>
          <label htmlFor="iterations" className="block text-sm font-medium text-gray-700">
            Number of Iterations
          </label>
          <input
            type="number"
            id="iterations"
            value={iterations}
            onChange={(e) => setIterations(parseInt(e.target.value, 10))}
            className="mt-1 block w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
            step="1000"
            title="The number of times the simulation will run. Higher numbers increase accuracy but take longer."
          />
        </div>
        <div>
          <label htmlFor="seed" className="block text-sm font-medium text-gray-700">
            Random Seed
          </label>
          <input
            type="number"
            id="seed"
            value={seed}
            onChange={(e) => setSeed(parseInt(e.target.value, 10))}
            className="mt-1 block w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
            title="A number used to initialize the random number generator. Using the same seed will produce the same results every time."
          />
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div>
            <label className="block text-sm font-medium text-gray-700">Distribution Shape</label>
            <p className="text-xs text-gray-500 mb-2">Select the probability distribution to model risks. PERT is recommended for most scenarios.</p>
            <fieldset className="mt-2" title="The mathematical curve used to model the uncertainty of risk impacts.">
            <legend className="sr-only">Distribution Shape</legend>
            <div className="space-y-2">
                {Object.values(DistributionShape).map((shape) => (
                <div key={shape} className="flex items-center">
                    <input
                    id={shape}
                    name="distribution-shape"
                    type="radio"
                    checked={distributionShape === shape}
                    onChange={() => setDistributionShape(shape)}
                    className="focus:ring-primary h-4 w-4 text-primary border-gray-300"
                    />
                    <label htmlFor={shape} className="ml-3 block text-sm font-medium text-gray-700">
                    {shape}
                    </label>
                </div>
                ))}
            </div>
            </fieldset>
        </div>
        {distributionShape === DistributionShape.BETA_GENERAL && (
            <div>
                 <label htmlFor="gamma" className="block text-sm font-medium text-gray-700">
                    Gamma (Shape)
                </label>
                 <p className="text-xs text-gray-500 mb-2">Controls the shape of the distribution. Higher values give more weight to the 'Most Likely' estimate. (Default: 4.0)</p>
                <input
                    type="number"
                    id="gamma"
                    value={gamma}
                    onChange={(e) => setGamma(parseFloat(e.target.value))}
                    className="mt-1 block w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                    step="0.1"
                    min="0"
                    title="The gamma parameter for the Beta-General distribution. Controls the peakiness of the curve."
                />
            </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleRunClick}
          disabled={isLoading}
          className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-primary hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Running Simulation...
            </>
          ) : (
            'Run Simulation'
          )}
        </button>
      </div>
       {isLoading && (
        <div className="mt-4 text-center text-gray-600">
          <p className="text-lg">Please wait, this may take a few moments.</p>
          <p className="text-sm">Generating probabilistic forecasts for cost and schedule...</p>
        </div>
       )}
    </div>
  );
};

export default SimulationRunner;