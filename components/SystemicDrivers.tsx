

import React from 'react';
import { Project, Driver, AnnualMultiplier } from '../types';
import { TrashIcon } from './icons';

interface SystemicDriversProps {
  project: Project;
  onDriverUpdate: (driverId: string, field: keyof Driver, value: any) => void;
  onAddDriver: () => void;
  onDeleteDriver: (driverId: string) => void;
}

const SystemicDrivers: React.FC<SystemicDriversProps> = ({ project, onDriverUpdate, onAddDriver, onDeleteDriver }) => {
    const drivers = project.drivers;
    const inputClass = "block w-full px-2 py-1 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm";
    const inputNumberClass = `${inputClass} text-right`;
    const addButtonClass = "px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary";
    const threePointEstimateTitle = "The three-point estimate for the driver's multiplier effect. A value of 1.1 means a 10% increase. Low: optimistic, Most Likely: realistic, High: pessimistic.";
    
    const handleAnnualMultiplierChange = (driverId: string, year: number, field: keyof AnnualMultiplier, value: string) => {
        const driver = drivers.find(d => d.id === driverId);
        if (!driver) return;
        
        const updatedMultipliers = driver.annualMultipliers.map(am =>
            am.year === year ? { ...am, [field]: Number(value) } : am
        );
        onDriverUpdate(driverId, 'annualMultipliers', updatedMultipliers);
    };

    return (
        <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex justify-between items-center mb-4">
                 <div>
                    <h3 className="text-xl font-semibold text-gray-800">Systemic Drivers</h3>
                    <p className="text-sm text-gray-500 mt-1">Define overarching factors that can influence multiple project elements and risks simultaneously.</p>
                </div>
                <button onClick={onAddDriver} className={addButtonClass}>Add Driver</button>
            </div>
            <div className="overflow-x-auto">
                {drivers.length > 0 ? (
                    <table className="min-w-full bg-white">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/5">Driver Name</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/3">Description</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Multiplier (Low)</th>
                                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Multiplier (ML)</th>
                                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Multiplier (High)</th>
                                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {drivers.map((driver) => (
                                <tr key={driver.id}>
                                    <td className="px-4 py-2 align-top">
                                        <input
                                            type="text"
                                            value={driver.name}
                                            onChange={(e) => onDriverUpdate(driver.id, 'name', e.target.value)}
                                            className={inputClass}
                                            title="A short, descriptive name for the systemic driver (e.g., Market Volatility)."
                                        />
                                    </td>
                                    <td className="px-4 py-2 align-top">
                                        <input
                                            type="text"
                                            value={driver.description}
                                            onChange={(e) => onDriverUpdate(driver.id, 'description', e.target.value)}
                                            className={inputClass}
                                             title="A brief explanation of what this driver represents."
                                        />
                                    </td>
                                    <td className="px-4 py-2 align-top">
                                        <select
                                            value={driver.isTimeBased ? 'time' : 'single'}
                                            onChange={(e) => onDriverUpdate(driver.id, 'isTimeBased', e.target.value === 'time')}
                                            className={inputClass}
                                            title="Select 'Single' for a constant multiplier or 'Time-Based' for annual multipliers over the project duration."
                                        >
                                            <option value="single">Single Multiplier</option>
                                            <option value="time">Time-Based (Annual)</option>
                                        </select>
                                    </td>
                                    <td className="px-4 py-2 align-top text-right">
                                        {driver.isTimeBased ? (
                                            <div className="space-y-1">
                                                {driver.annualMultipliers.map(am => (
                                                     <div key={am.year} className="flex items-center justify-end space-x-2">
                                                        <label className="text-xs text-gray-500">Y{am.year}</label>
                                                        <input type="number" step="0.01" value={am.low} onChange={(e) => handleAnnualMultiplierChange(driver.id, am.year, 'low', e.target.value)} className={`${inputNumberClass} w-24`} title={`Year ${am.year} - ${threePointEstimateTitle}`}/>
                                                     </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <input type="number" step="0.01" value={driver.multiplierLow} onChange={(e) => onDriverUpdate(driver.id, 'multiplierLow', e.target.value)} className={inputNumberClass} title={threePointEstimateTitle} />
                                        )}
                                    </td>
                                    <td className="px-4 py-2 align-top text-right">
                                        {driver.isTimeBased ? (
                                            <div className="space-y-1">
                                                {driver.annualMultipliers.map(am => (
                                                    <input key={am.year} type="number" step="0.01" value={am.mostLikely} onChange={(e) => handleAnnualMultiplierChange(driver.id, am.year, 'mostLikely', e.target.value)} className={`${inputNumberClass} w-24`} title={`Year ${am.year} - ${threePointEstimateTitle}`}/>
                                                ))}
                                            </div>
                                        ) : (
                                            <input type="number" step="0.01" value={driver.multiplierMostLikely} onChange={(e) => onDriverUpdate(driver.id, 'multiplierMostLikely', e.target.value)} className={inputNumberClass} title={threePointEstimateTitle} />
                                        )}
                                    </td>
                                    <td className="px-4 py-2 align-top text-right">
                                        {driver.isTimeBased ? (
                                             <div className="space-y-1">
                                                {driver.annualMultipliers.map(am => (
                                                    <input key={am.year} type="number" step="0.01" value={am.high} onChange={(e) => handleAnnualMultiplierChange(driver.id, am.year, 'high', e.target.value)} className={`${inputNumberClass} w-24`} title={`Year ${am.year} - ${threePointEstimateTitle}`}/>
                                                ))}
                                            </div>
                                        ) : (
                                            <input type="number" step="0.01" value={driver.multiplierHigh} onChange={(e) => onDriverUpdate(driver.id, 'multiplierHigh', e.target.value)} className={inputNumberClass} title={threePointEstimateTitle} />
                                        )}
                                    </td>
                                    <td className="px-4 py-2 align-top text-right">
                                        <button onClick={() => onDeleteDriver(driver.id)} className="text-gray-400 hover:text-red-600 p-1" title="Delete Driver">
                                            <TrashIcon className="w-5 h-5" />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <p className="text-gray-500 text-center py-4">No systemic drivers defined. Add a driver to model project-wide uncertainties.</p>
                )}
            </div>
        </div>
    );
};

export default SystemicDrivers;