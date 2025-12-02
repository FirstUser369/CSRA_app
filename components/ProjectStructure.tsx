
import React, { useState, useMemo } from 'react';
import { Project, Phase, Segment, DEFAULT_RISK_CATEGORIES } from '../types';
import { TrashIcon, ChevronDownIcon, ChevronUpIcon } from './icons';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import MoneyInput from './MoneyInput';

interface ProjectStructureProps {
  project: Project;
  onPhaseUpdate: (phaseId: string, field: keyof Phase, value: any) => void;
  onSegmentUpdate: (segmentId: string, field: keyof Segment, value: any) => void;
  onAddPhase: (segmentId: string) => void;
  onDeletePhase: (phaseId: string) => void;
  onAddSegment: () => void;
  onDeleteSegment: (segmentId: string) => void;
  onUpdateProject: (field: keyof Project, value: any) => void;
}

const Card: React.FC<{ title: string; children: React.ReactNode; className?: string; action?: React.ReactNode }> = ({ title, children, className, action }) => (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
        <div className="flex justify-between items-center mb-4">
            <h3 className="text-xl font-semibold text-gray-800">{title}</h3>
            {action}
        </div>
        {children}
    </div>
);

const formatCurrency = (val: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

// Generate a color based on string hash for dynamic categories
const stringToColor = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
};

const CashFlowChart: React.FC<{ project: Project }> = ({ project }) => {
    const cashFlowData = useMemo(() => {
        const phases = project.phases;
        if (phases.length === 0) return [];

        const timestamps = phases.map(p => [new Date(p.startDate).getTime(), new Date(p.endDate).getTime()]).flat();
        if (timestamps.some(isNaN)) return [];
        
        const minYear = new Date(Math.min(...timestamps)).getFullYear();
        const maxYear = new Date(Math.max(...timestamps)).getFullYear();

        const data: any[] = [];
        for (let y = minYear; y <= maxYear + 1; y++) {
            data.push({ year: y, total: 0 });
        }

        const addToData = (year: number, key: string, amount: number) => {
            const row = data.find(d => d.year === year);
            if (row) {
                row[key] = (row[key] || 0) + amount;
                row.total += amount;
            }
        };

        const distributeCost = (start: string, end: string, cost: number, name: string) => {
             const startDate = new Date(start);
             const endDate = new Date(end);
             if (startDate >= endDate) return;

             const totalDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
             const costPerDay = cost / Math.max(1, totalDays);

             let current = new Date(startDate);
             while (current < endDate) {
                 const currentYear = current.getFullYear();
                 const endOfYear = new Date(currentYear, 11, 31);
                 const segmentEnd = endOfYear < endDate ? endOfYear : endDate;
                 const daysInYear = Math.max(0, (segmentEnd.getTime() - current.getTime()) / (1000 * 60 * 60 * 24));
                 const yearlyCost = daysInYear * costPerDay;
                 addToData(currentYear, name, yearlyCost);
                 current = new Date(currentYear + 1, 0, 1);
             }
        };

        phases.forEach(p => {
            distributeCost(p.startDate, p.endDate, Number(p.baseCostMostLikely), p.name);
        });

        return data.filter(d => d.total > 0);

    }, [project.phases]);

    if (cashFlowData.length === 0) return <p className="text-gray-500 text-center py-4">Define phases with valid dates to see cash flow.</p>;

    const keys = Array.from(new Set(project.phases.map(p => p.name)));

    return (
        <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashFlowData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="year" />
                    <YAxis tickFormatter={(val) => `$${val / 1000000}M`} />
                    <Tooltip formatter={(val: number) => formatCurrency(val)} />
                    <Legend />
                    {keys.map((key) => (
                        <Bar key={key} dataKey={key} stackId="a" fill={stringToColor(key)} />
                    ))}
                </BarChart>
            </ResponsiveContainer>
        </div>
    );
};

const GanttChart: React.FC<{ project: Project }> = ({ project }) => {
    const { phases, segments } = project;
    
    const timelineData = useMemo(() => {
        if (phases.length === 0) return null;

        const allStarts = phases.map(p => new Date(p.startDate).getTime());
        const allEnds = phases.map(p => new Date(p.endDate).getTime());
        const minDate = Math.min(...allStarts);
        const maxDate = Math.max(...allEnds);
        const totalDuration = maxDate - minDate;
        
        const buffer = totalDuration * 0.05;
        const timelineStart = minDate;
        const timelineEnd = maxDate + buffer; 
        const timelineDuration = timelineEnd - timelineStart;

        if (timelineDuration <= 0) return null;

        const getPosition = (start: number, end: number) => {
            const left = ((start - timelineStart) / timelineDuration) * 100;
            const width = ((end - start) / timelineDuration) * 100;
            return { left: `${Math.max(0, left)}%`, width: `${Math.max(0.5, width)}%` };
        };

        // Group Phases by Segment
        const items = segments.map(seg => {
            const segPhases = phases.filter(p => p.segmentId === seg.id).map(p => ({
                id: p.id,
                name: p.name,
                ...getPosition(new Date(p.startDate).getTime(), new Date(p.endDate).getTime())
            }));

            // Don't show segment if it has no phases
            if (segPhases.length === 0) return null;

            return {
                id: seg.id,
                name: seg.name,
                phases: segPhases
            };
        }).filter(item => item !== null) as {id: string, name: string, phases: any[]}[];

        // Generate years markers
        const startDateObj = new Date(timelineStart);
        const endDateObj = new Date(timelineEnd);
        const markers = [];
        const currentCursor = new Date(startDateObj.getFullYear(), 0, 1);
        
        while (currentCursor.getTime() <= endDateObj.getTime()) {
            if (currentCursor.getTime() >= timelineStart) {
                const left = ((currentCursor.getTime() - timelineStart) / timelineDuration) * 100;
                markers.push({ year: currentCursor.getFullYear(), left: `${left}%` });
            }
            currentCursor.setFullYear(currentCursor.getFullYear() + 1);
        }

        return { items, markers };
    }, [phases, segments]);

    if (!timelineData) return <p className="text-gray-500 text-center py-4">Define phases with valid dates to see the schedule.</p>;

    return (
        <div className="mt-4 border rounded-lg bg-gray-50 p-4 overflow-x-auto">
            <div className="relative min-w-[600px]">
                {/* Time Axis */}
                <div className="h-8 border-b border-gray-300 relative mb-2">
                    {timelineData.markers.map(m => (
                        <div key={m.year} className="absolute bottom-0 border-l border-gray-400 pl-1 text-xs text-gray-600" style={{ left: m.left, height: '100%' }}>
                            {m.year}
                        </div>
                    ))}
                </div>

                {/* Bars */}
                <div className="space-y-4">
                    {timelineData.items.map(seg => (
                        <div key={seg.id} className="space-y-1">
                            <div className="text-xs font-bold text-gray-700 truncate mb-1">{seg.name}</div>
                            {seg.phases.map(phase => (
                                <div key={phase.id} className="flex items-center group relative h-6">
                                     <div className="w-24 text-xs text-gray-500 truncate pr-2 text-right shrink-0">{phase.name}</div>
                                     <div className="flex-grow h-full relative border-l border-gray-200">
                                         <div 
                                            className="absolute top-1 bottom-1 rounded shadow-sm opacity-80 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[10px] text-white overflow-hidden whitespace-nowrap px-1"
                                            style={{ left: phase.left, width: phase.width, backgroundColor: stringToColor(phase.name) }}
                                            title={`${phase.name} (${seg.name})`}
                                        >
                                        </div>
                                     </div>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const PhaseAccordionItem: React.FC<{
    phase: Phase;
    drivers: Project['drivers'];
    riskCategories: string[];
    onUpdate: (id: string, field: keyof Phase, val: any) => void;
    onDelete: (id: string) => void;
}> = ({ phase, drivers, riskCategories, onUpdate, onDelete }) => {
    const inputClass = "block w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm";
    const labelClass = "block text-xs font-medium text-gray-500 mb-1";

    return (
        <div className="border rounded-md bg-white shadow-sm mb-2 p-3">
            <div className="flex items-center justify-between gap-4">
                 <div className="flex-grow grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                    <div>
                         <label className={labelClass}>Phase Type</label>
                         <input 
                            list="riskCategories" 
                            value={phase.name} 
                            onChange={(e) => onUpdate(phase.id, 'name', e.target.value)} 
                            className={inputClass} 
                            placeholder="Select or Type..."
                        />
                         <datalist id="riskCategories">
                            {riskCategories.map(c => <option key={c} value={c} />)}
                         </datalist>
                    </div>
                    <div className="col-span-1 md:col-span-2 grid grid-cols-2 gap-2">
                        <div>
                            <label className={labelClass}>Start Date</label>
                            <input type="date" value={phase.startDate} onChange={(e) => onUpdate(phase.id, 'startDate', e.target.value)} className={inputClass} />
                        </div>
                        <div>
                            <label className={labelClass}>End Date</label>
                            <input type="date" value={phase.endDate} onChange={(e) => onUpdate(phase.id, 'endDate', e.target.value)} className={inputClass} />
                        </div>
                    </div>
                     <div>
                        <label className={labelClass}>Design %</label>
                        <input type="number" value={phase.designCompletion} onChange={(e) => onUpdate(phase.id, 'designCompletion', e.target.value)} min="0" max="100" className={inputClass} />
                    </div>
                 </div>
                 <button onClick={() => onDelete(phase.id)} className="text-gray-400 hover:text-red-600 self-center mt-4">
                    <TrashIcon className="w-4 h-4" />
                </button>
            </div>
            
            <div className="mt-3 pt-3 border-t grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                 <div>
                     <label className={labelClass}>Cost Driver</label>
                     <select value={phase.driverId || ''} onChange={(e) => onUpdate(phase.id, 'driverId', e.target.value)} className={inputClass}>
                        <option value="">None</option>
                        {drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                </div>
                 <div>
                    <label className={labelClass}>Low Cost ($M)</label>
                    <MoneyInput value={phase.baseCostLow} onChange={(val) => onUpdate(phase.id, 'baseCostLow', val)} className={inputClass} />
                 </div>
                 <div>
                    <label className={labelClass}>Most Likely Cost ($M)</label>
                    <MoneyInput value={phase.baseCostMostLikely} onChange={(val) => onUpdate(phase.id, 'baseCostMostLikely', val)} className={inputClass} />
                 </div>
                 <div>
                    <label className={labelClass}>High Cost ($M)</label>
                    <MoneyInput value={phase.baseCostHigh} onChange={(val) => onUpdate(phase.id, 'baseCostHigh', val)} className={inputClass} />
                 </div>
            </div>
        </div>
    );
};

const SegmentAccordionItem: React.FC<{
    segment: Segment;
    project: Project;
    onUpdate: (id: string, field: keyof Segment, val: any) => void;
    onDelete: (id: string) => void;
    onAddPhase: (segmentId: string) => void;
    onUpdatePhase: (id: string, field: keyof Phase, val: any) => void;
    onDeletePhase: (id: string) => void;
}> = ({ segment, project, onUpdate, onDelete, onAddPhase, onUpdatePhase, onDeletePhase }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const phases = project.phases.filter(p => p.segmentId === segment.id);
    const inputClass = "block w-full px-3 py-2 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm";

    // Calculate total cost for display
    const totalCost = phases.reduce((sum, p) => sum + Number(p.baseCostMostLikely), 0);

    return (
        <div className="border border-gray-200 rounded-lg bg-white shadow-sm mb-4 overflow-hidden transition-shadow hover:shadow-md">
            {/* Segment Header */}
            <div 
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-3">
                    <div className={`transform transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                        <ChevronDownIcon className="w-5 h-5 text-gray-500" />
                    </div>
                    <div onClick={e => e.stopPropagation()} className="w-full sm:w-96">
                        <input 
                            type="text" 
                            value={segment.name} 
                            onChange={(e) => onUpdate(segment.id, 'name', e.target.value)} 
                            className="text-lg font-semibold text-gray-800 bg-transparent border-none focus:ring-0 p-0 w-full hover:bg-white hover:shadow-sm rounded px-1 transition-all"
                            placeholder="Segment Name"
                        />
                    </div>
                </div>
                
                <div className="flex items-center gap-6 mt-3 sm:mt-0">
                     <div className="text-right">
                        <div className="text-sm font-bold text-gray-800 font-mono">{formatCurrency(totalCost)}</div>
                        <div className="text-xs text-gray-500">Total Base Cost (ML)</div>
                     </div>
                     <button 
                        onClick={(e) => { e.stopPropagation(); onDelete(segment.id); }} 
                        className="text-gray-400 hover:text-red-600 p-2 rounded-full hover:bg-red-50 transition-colors"
                        title="Delete Segment"
                    >
                        <TrashIcon className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Segment Body (Phases) */}
            {isExpanded && (
                <div className="p-6 border-t border-gray-200 bg-gray-100">
                    <div className="flex justify-between items-center mb-3">
                        <h5 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Phases (Activities)</h5>
                        <button 
                            onClick={() => onAddPhase(segment.id)} 
                            className="text-xs bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-3 py-2 rounded-md shadow-sm font-medium transition-colors flex items-center gap-1"
                        >
                            <span className="text-lg leading-none">+</span> Add Phase
                        </button>
                    </div>
                    
                    {phases.length > 0 ? (
                        <div className="space-y-2">
                            {phases.map(phase => (
                                <PhaseAccordionItem 
                                    key={phase.id} 
                                    phase={phase}
                                    drivers={project.drivers}
                                    riskCategories={project.riskCategories}
                                    onUpdate={onUpdatePhase}
                                    onDelete={onDeletePhase}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-6 text-gray-500 bg-white rounded-md border border-dashed border-gray-300">
                            No phases defined for this segment. Add phases like 'Design', 'Construction', etc.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const ProjectStructure: React.FC<ProjectStructureProps> = ({ project, onSegmentUpdate, onPhaseUpdate, onAddSegment, onDeleteSegment, onAddPhase, onDeletePhase, onUpdateProject }) => {
    const [activeTab, setActiveTab] = useState<'breakdown' | 'schedule' | 'cashflow'>('breakdown');
    const [newCategory, setNewCategory] = useState('');
    const [showCatManager, setShowCatManager] = useState(false);
    const addButtonClass = "px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary";

    const handleAddCategory = () => {
        if (newCategory && !project.riskCategories.includes(newCategory)) {
            onUpdateProject('riskCategories', [...project.riskCategories, newCategory]);
            setNewCategory('');
        }
    };

    const handleDeleteCategory = (cat: string) => {
        onUpdateProject('riskCategories', project.riskCategories.filter(c => c !== cat));
    };

    // Handle orphaned phases (shouldn't happen with normal UI usage)
    const orphanedPhases = project.phases.filter(p => !project.segments.some(s => s.id === p.segmentId));

    return (
        <div className="space-y-8">
            {/* Navigation Tabs */}
            <div className="border-b border-gray-200">
                <nav className="-mb-px flex space-x-8" aria-label="Tabs">
                    <button
                        onClick={() => setActiveTab('breakdown')}
                        className={`${activeTab === 'breakdown' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
                    >
                        Project Segments & Phases
                    </button>
                    <button
                        onClick={() => setActiveTab('schedule')}
                        className={`${activeTab === 'schedule' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
                    >
                        Schedule (Gantt)
                    </button>
                    <button
                        onClick={() => setActiveTab('cashflow')}
                        className={`${activeTab === 'cashflow' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
                    >
                        Cash Flow Analysis
                    </button>
                </nav>
            </div>

            {/* Tab Content */}
            {activeTab === 'breakdown' && (
                 <Card 
                    title="Project Segments (Mini Projects)" 
                    action={
                        <div className="flex gap-2">
                             <button onClick={() => setShowCatManager(!showCatManager)} className="px-3 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-50">
                                {showCatManager ? 'Hide Categories' : 'Manage Phase Categories'}
                            </button>
                            <button onClick={onAddSegment} className={addButtonClass}>Add Segment</button>
                        </div>
                    }
                >
                    {/* Category Manager */}
                    {showCatManager && (
                        <div className="mb-6 p-4 bg-red-50 rounded-md border border-red-100">
                            <h4 className="text-sm font-bold text-red-800 mb-2">Phase/Risk Categories</h4>
                            <p className="text-xs text-red-600 mb-3">Define the standard list of phase names (e.g., Design, Construction) used in segments and risks.</p>
                            <div className="flex gap-2 mb-3">
                                <input 
                                    type="text" 
                                    value={newCategory} 
                                    onChange={(e) => setNewCategory(e.target.value)} 
                                    className="block w-full px-2 py-1 bg-white border border-red-300 rounded-md text-sm" 
                                    placeholder="New Category Name"
                                />
                                <button onClick={handleAddCategory} className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700">Add</button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {project.riskCategories.map(cat => (
                                    <span key={cat} className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-white text-red-800 border border-red-200">
                                        {cat}
                                        <button onClick={() => handleDeleteCategory(cat)} className="ml-1 text-red-400 hover:text-red-500">×</button>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="min-h-[300px]">
                        {project.segments.length > 0 ? (
                            <div className="space-y-4">
                                {project.segments.map((segment) => (
                                    <SegmentAccordionItem 
                                        key={segment.id} 
                                        segment={segment} 
                                        project={project}
                                        onUpdate={onSegmentUpdate}
                                        onDelete={onDeleteSegment}
                                        onAddPhase={onAddPhase}
                                        onUpdatePhase={onPhaseUpdate}
                                        onDeletePhase={onDeletePhase}
                                    />
                                ))}
                            </div>
                        ) : (
                            <p className="text-gray-500 text-center py-10 bg-gray-50 rounded-lg border border-dashed">No segments defined. Add a segment (e.g., "Main Bridge Span") to get started.</p>
                        )}
                        
                         {orphanedPhases.length > 0 && (
                            <div className="mt-8 p-4 border border-red-200 bg-red-50 rounded-md">
                                <h4 className="text-red-800 font-semibold mb-2">Orphaned Phases</h4>
                                <div className="space-y-2">
                                    {orphanedPhases.map(p => (
                                        <div key={p.id} className="flex justify-between items-center text-sm bg-white p-3 rounded border border-red-100">
                                            <span className="font-medium text-gray-700">{p.name} (ID: {p.id})</span>
                                            <button onClick={() => onDeletePhase(p.id)} className="text-red-600 hover:underline">Delete</button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </Card>
            )}

            {activeTab === 'schedule' && (
                 <Card title="Project Schedule">
                    <p className="text-sm text-gray-500 mb-4">Visualization of project phases grouped by segment.</p>
                    <GanttChart project={project} />
                </Card>
            )}

             {activeTab === 'cashflow' && (
                 <Card title="Cash Flow (Year of Expenditure)">
                    <p className="text-sm text-gray-500 mb-4">Estimated yearly expenditure based on phase timelines and linear cost distribution.</p>
                    <CashFlowChart project={project} />
                </Card>
            )}
        </div>
    );
};

export default ProjectStructure;