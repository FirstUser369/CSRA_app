
import React, { useState, useEffect, useRef } from 'react';
import { Project, Risk, RiskType, DependencyType, MitigationStatus } from '../types';
import { TrashIcon } from './icons';
import MoneyInput from './MoneyInput';

interface RiskRegisterProps {
  project: Project;
  onRiskUpdate: (riskId: string, field: keyof Risk, value: any) => void;
  onAddRisk: () => void;
  onDeleteRisk: (riskId: string) => void;
  highlightedRiskId?: string | null;
  onClearHighlight: () => void;
}

const RiskRegister: React.FC<RiskRegisterProps> = ({ project, onRiskUpdate, onAddRisk, onDeleteRisk, highlightedRiskId, onClearHighlight }) => {
  const [expandedRiskId, setExpandedRiskId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const highlightedRowRef = useRef<HTMLTableRowElement>(null);
  
  const totalPages = Math.ceil(project.risks.length / itemsPerPage);
  const paginatedRisks = project.risks.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => {
    if (highlightedRiskId) {
      const riskIndex = project.risks.findIndex(r => r.id === highlightedRiskId);
      if (riskIndex !== -1) {
        const targetPage = Math.floor(riskIndex / itemsPerPage) + 1;
        setCurrentPage(targetPage);
        setExpandedRiskId(highlightedRiskId);
      }
    }
  }, [highlightedRiskId, project.risks, itemsPerPage]);

  useEffect(() => {
    if (highlightedRiskId && paginatedRisks.some(r => r.id === highlightedRiskId)) {
        highlightedRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentPage, highlightedRiskId, paginatedRisks]);
  
  const handleToggleExpand = (riskId: string) => {
    setExpandedRiskId(expandedRiskId === riskId ? null : riskId);
  };

  const getSegmentName = (segmentId?: string) => {
      if (!segmentId) return 'Project Wide';
      return project.segments.find(s => s.id === segmentId)?.name || 'Unknown Segment';
  };

  const inputClass = "block w-full px-2 py-1 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm";
  const inputNumberClass = `${inputClass} text-right`;
  const addButtonClass = "px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary";
  const threePointEstimateTitle = "The three-point estimate for the potential impact. Low: optimistic, Most Likely: realistic, High: pessimistic.";

  const DetailRow: React.FC<{ risk: Risk }> = ({ risk }) => (
    <tr className={`bg-gray-50 ${risk.id === highlightedRiskId ? 'ring-2 ring-accent' : ''}`}>
        <td colSpan={7} className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Column 1: Description & Response */}
                <div className="space-y-4">
                    <div>
                        <label className="text-xs font-semibold text-gray-600">Description</label>
                        <textarea 
                            value={risk.description} 
                            onChange={(e) => onRiskUpdate(risk.id, 'description', e.target.value)} 
                            className={`${inputClass} min-h-[80px]`}
                            rows={4}
                            title="A detailed explanation of the risk event, its causes, and potential consequences."
                        />
                    </div>
                     <div>
                        <label className="text-xs font-semibold text-gray-600">Risk Response (Mitigation Plan)</label>
                        <textarea 
                            value={risk.response} 
                            onChange={(e) => onRiskUpdate(risk.id, 'response', e.target.value)} 
                            className={`${inputClass} min-h-[80px]`}
                            rows={4}
                            title="The planned strategy to manage or mitigate this risk."
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                         <div>
                            <label className="text-xs font-semibold text-gray-600">Risk Owner</label>
                            <input 
                                type="text" 
                                value={risk.owner || ''} 
                                onChange={(e) => onRiskUpdate(risk.id, 'owner', e.target.value)} 
                                className={inputClass} 
                                placeholder="Name / Dept"
                                title="The person or department responsible for managing this risk."
                            />
                         </div>
                         <div>
                            <label className="text-xs font-semibold text-gray-600">Mitigation Status</label>
                            <select 
                                value={risk.mitigationStatus || MitigationStatus.PROPOSED} 
                                onChange={(e) => onRiskUpdate(risk.id, 'mitigationStatus', e.target.value as MitigationStatus)} 
                                className={inputClass}
                            >
                                {Object.values(MitigationStatus).map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                         </div>
                    </div>
                    <div>
                        <label className="text-xs font-semibold text-gray-600">Affected Segment</label>
                        <select 
                            value={risk.segmentId || ''} 
                            onChange={(e) => onRiskUpdate(risk.id, 'segmentId', e.target.value || undefined)} 
                            className={inputClass}
                            title="Link this risk to a specific segment. Schedule impacts will apply to the segment's phase matching the risk category."
                        >
                            <option value="">-- Project Wide / General --</option>
                            {project.segments.map(seg => (
                                <option key={seg.id} value={seg.id}>{seg.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
                
                {/* Column 2: Cost & Schedule Impact */}
                <div className="space-y-4">
                    <div className="p-3 border rounded-md bg-white">
                        <label className="text-xs font-semibold text-gray-600">Cost Impact ($M)</label>
                         <select value={risk.type} onChange={(e) => onRiskUpdate(risk.id, 'type', e.target.value as RiskType)} className={`${inputClass} mt-1`} title="Whether this risk is a 'Threat' (adds cost) or an 'Opportunity' (reduces cost).">
                            {Object.values(RiskType).map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <div className="grid grid-cols-3 gap-2 mt-2">
                           <MoneyInput placeholder="Low" value={risk.costLow} onChange={(val) => onRiskUpdate(risk.id, 'costLow', val)} className={inputNumberClass} title={threePointEstimateTitle} />
                           <MoneyInput placeholder="Most Likely" value={risk.costMostLikely} onChange={(val) => onRiskUpdate(risk.id, 'costMostLikely', val)} className={inputNumberClass} title={threePointEstimateTitle} />
                           <MoneyInput placeholder="High" value={risk.costHigh} onChange={(val) => onRiskUpdate(risk.id, 'costHigh', val)} className={inputNumberClass} title={threePointEstimateTitle} />
                        </div>
                    </div>
                    <div className="p-3 border rounded-md bg-white">
                        <label className="text-xs font-semibold text-gray-600">Schedule Impact (Months)</label>
                        <select value={risk.scheduleType} onChange={(e) => onRiskUpdate(risk.id, 'scheduleType', e.target.value as RiskType)} className={`${inputClass} mt-1`} title="Whether this risk is a 'Threat' (adds time) or an 'Opportunity' (saves time).">
                           {Object.values(RiskType).map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <div className="grid grid-cols-3 gap-2 mt-2">
                           <input type="number" placeholder="Low" value={risk.scheduleLow} onChange={(e) => onRiskUpdate(risk.id, 'scheduleLow', e.target.value)} className={inputNumberClass} title={threePointEstimateTitle} />
                           <input type="number" placeholder="Most Likely" value={risk.scheduleMostLikely} onChange={(e) => onRiskUpdate(risk.id, 'scheduleMostLikely', e.target.value)} className={inputNumberClass} title={threePointEstimateTitle} />
                           <input type="number" placeholder="High" value={risk.scheduleHigh} onChange={(e) => onRiskUpdate(risk.id, 'scheduleHigh', e.target.value)} className={inputNumberClass} title={threePointEstimateTitle} />
                        </div>
                    </div>
                </div>

                {/* Column 3: Dependencies & Drivers */}
                <div className="space-y-4">
                     <div className="p-3 border rounded-md bg-white">
                        <label className="text-xs font-semibold text-gray-600">Dependency</label>
                        <select value={risk.dependencyType} onChange={(e) => onRiskUpdate(risk.id, 'dependencyType', e.target.value as DependencyType)} className={`${inputClass} mt-1`} title="Defines the relationship with another risk. 'Mutually Inclusive' means if this risk occurs, the other one does too.">
                            {Object.values(DependencyType).map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                         {risk.dependencyType !== DependencyType.INDEPENDENT && (
                            <div className="mt-2">
                                <label className="text-xs text-gray-500">Dependent On</label>
                                <select value={risk.dependentRiskId || ''} onChange={(e) => onRiskUpdate(risk.id, 'dependentRiskId', e.target.value)} className={`${inputClass} mt-1`}>
                                    <option value="">-- Select Risk --</option>
                                    {project.risks.filter(r => r.id !== risk.id).map(r => (
                                        <option key={r.id} value={r.id}>{r.id}: {r.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                    <div className="p-3 border rounded-md bg-white">
                        <label className="text-xs font-semibold text-gray-600">Probability Driver</label>
                        <select 
                            value={risk.driverId || ''} 
                            onChange={(e) => onRiskUpdate(risk.id, 'driverId', e.target.value)} 
                            className={`${inputClass} mt-1`} 
                        >
                            <option value="">None</option>
                            {project.drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                    </div>
                </div>
            </div>
        </td>
    </tr>
  );

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-4">
        <div>
            <h3 className="text-xl font-semibold text-gray-800">Risk Register</h3>
            {highlightedRiskId && (
                <button onClick={onClearHighlight} className="text-sm text-accent hover:underline mt-1">
                    Clear Highlight
                </button>
            )}
        </div>
        <button onClick={onAddRisk} className={addButtonClass}>Add Risk</button>
      </div>
      <div className="overflow-x-auto">
        {project.risks.length > 0 ? (
          <>
          <table className="min-w-full bg-white">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-8">Sim</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">ID</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-1/4">Risk Event Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Affected Segment</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category (Phase)</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedRisks.map((risk) => (
                <React.Fragment key={risk.id}>
                <tr 
                    ref={risk.id === highlightedRiskId ? highlightedRowRef : null}
                    onClick={() => handleToggleExpand(risk.id)} 
                    className={`cursor-pointer hover:bg-gray-50 ${risk.id === highlightedRiskId ? 'bg-red-100 ring-2 ring-accent' : ''}`}
                >
                   <td className="px-4 py-2 whitespace-nowrap text-sm text-center">
                        <input type="checkbox" checked={risk.active} onChange={(e) => onRiskUpdate(risk.id, 'active', e.target.checked)} className="focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded" title="Include this risk in the Monte Carlo simulation." />
                   </td>
                   <td className="px-4 py-2 whitespace-nowrap text-sm font-mono text-gray-500" title="Unique identifier.">{risk.id}</td>
                   <td className="px-4 py-2 whitespace-normal text-sm font-medium text-gray-900">
                     <input type="text" value={risk.name} onClick={e => e.stopPropagation()} onChange={(e) => onRiskUpdate(risk.id, 'name', e.target.value)} className={inputClass} />
                   </td>
                   <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-600">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            {getSegmentName(risk.segmentId)}
                        </span>
                   </td>
                   <td className="px-4 py-2 whitespace-nowrap text-sm">
                        <div className="flex flex-col">
                             <span className={`text-xs font-semibold ${risk.mitigationStatus === MitigationStatus.ACTIVE ? 'text-green-600' : risk.mitigationStatus === MitigationStatus.CLOSED ? 'text-gray-400' : 'text-amber-600'}`}>
                                {risk.mitigationStatus || 'Proposed'}
                             </span>
                             {risk.owner && <span className="text-[10px] text-gray-500 truncate w-24">{risk.owner}</span>}
                        </div>
                   </td>
                   <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                     <input 
                        list={`cat-list-${risk.id}`}
                        value={risk.category} 
                        onClick={e => e.stopPropagation()} 
                        onChange={(e) => onRiskUpdate(risk.id, 'category', e.target.value)} 
                        className={inputClass}
                        placeholder="Type or Select..."
                     />
                     <datalist id={`cat-list-${risk.id}`}>
                        {project.riskCategories.map(c => <option key={c} value={c} />)}
                     </datalist>
                   </td>
                    <td className="px-4 py-2 whitespace-nowrap text-sm text-right">
                       <button onClick={(e) => { e.stopPropagation(); onDeleteRisk(risk.id); }} className="text-gray-400 hover:text-red-600 p-1" title="Delete Risk">
                         <TrashIcon className="w-5 h-5" />
                       </button>
                     </td>
                </tr>
                {expandedRiskId === risk.id && <DetailRow risk={risk} />}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {/* Pagination Controls */}
           <div className="flex justify-between items-center mt-4">
              <div>
                <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))} className={inputClass}>
                    <option value="5">5 per page</option>
                    <option value="10">10 per page</option>
                    <option value="20">20 per page</option>
                    <option value="50">50 per page</option>
                </select>
              </div>
              <div className="flex items-center space-x-2">
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1 border rounded-md disabled:opacity-50">Prev</button>
                <span>Page {currentPage} of {totalPages}</span>
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1 border rounded-md disabled:opacity-50">Next</button>
              </div>
            </div>
          </>
        ) : (
          <p className="text-gray-500 text-center py-4">No risks found. Import a CSV or add a risk to get started.</p>
        )}
      </div>
    </div>
  );
};

export default RiskRegister;