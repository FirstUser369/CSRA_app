
import React, { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, Cell, LineChart, Line, ScatterChart, Scatter, ZAxis } from 'recharts';
import { SimulationResult, Project, RiskType, Risk } from '../types';

interface ReportingDashboardProps {
  results: SimulationResult | null;
  project: Project;
  onHighlightRisk: (riskId: string) => void;
}

const StatCard: React.FC<{ title: string; value: string; description: string; riskId?: string; onHighlightRisk?: (riskId: string) => void; className?: string }> = ({ title, value, description, riskId, onHighlightRisk, className }) => (
    <div className={`bg-white p-6 rounded-lg shadow-md flex flex-col ${riskId && onHighlightRisk ? 'hover:shadow-lg hover:ring-2 hover:ring-primary transition-shadow' : ''} ${className}`}>
        <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</h4>
        <p className="text-3xl font-bold text-primary mt-1">{value}</p>
        <p className="text-sm text-gray-500 mt-2 flex-grow">{description}</p>
        {riskId && onHighlightRisk && (
             <button onClick={() => onHighlightRisk(riskId)} className="text-sm text-primary hover:underline mt-2 font-semibold self-start">
                View Risk Details
             </button>
        )}
    </div>
);


const ReportingDashboard: React.FC<ReportingDashboardProps> = ({ results, project, onHighlightRisk }) => {
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [viewMode, setViewMode] = useState<'CY' | 'YOE'>('CY');
    const [rawCurrentPage, setRawCurrentPage] = useState(1);
    const rawItemsPerPage = 10;

    const formatCurrency = (value: number) => `$${(value / 1000000).toFixed(2)}M`;
    const formatCurrencyDetailed = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
    const formatMonths = (value: number) => `${value.toFixed(1)} Months`;

    if (!results) {
        return (
            <div className="flex items-center justify-center h-64 bg-white rounded-lg shadow-md">
                <p className="text-lg text-gray-500">Run a simulation to view the reporting dashboard.</p>
            </div>
        );
    }

    // Select Data based on View Mode
    const dataSet = viewMode === 'CY' ? results.cy : results.yoe;
    const baseCost = dataSet.baseCost;

    // Data prep for S-Curve
    const sCurveData = useMemo(() => {
        return dataSet.costPercentiles.map(cp => ({
            cost: baseCost + cp.value, // Total Cost = Base + Contingency
            percentile: cp.percentile
        }));
    }, [dataSet, baseCost]);

    // Data prep for JCL Scatter Plot (Limit points)
    const jclData = useMemo(() => {
         if (!results?.rawData) return [];
         const limit = 1000;
         const step = Math.max(1, Math.floor(results.rawData.length / limit));
         return results.rawData.filter((_, i) => i % step === 0).map(row => ({
             totalCost: baseCost + (viewMode === 'CY' ? row.costContingencyCY : row.costContingencyYOE),
             scheduleDelay: row.scheduleContingency
         }));
    }, [results, baseCost, viewMode]);

    const threatOpportunityStats = useMemo(() => {
        const activeRisks = project.risks.filter(r => r.active);
        const threats = activeRisks.filter(r => r.type === RiskType.THREAT);
        const opportunities = activeRisks.filter(r => r.type === RiskType.OPPORTUNITY);
        const totalThreatML = threats.reduce((sum, r) => sum + r.costMostLikely, 0);
        const totalOpportunityML = opportunities.reduce((sum, r) => sum + r.costMostLikely, 0);
        return {
            threatCount: threats.length,
            opportunityCount: opportunities.length,
            totalThreatML,
            totalOpportunityML
        };
    }, [project.risks]);
    
    // Sort logic for Worst Case based on View Mode
    const worstIterations = useMemo(() => {
        if (!results?.rawData) return [];
        return [...results.rawData]
            .sort((a, b) => (viewMode === 'CY' ? b.costContingencyCY - a.costContingencyCY : b.costContingencyYOE - a.costContingencyYOE))
            .slice(0, 5);
    }, [results?.rawData, viewMode]);

    const riskMap = useMemo(() => {
        return new Map(project.risks.map(r => [r.id, r]));
    }, [project.risks]);

    const riskSkewAnalysis = useMemo(() => {
        const analysis = {
            left: { count: 0, exposure: 0, risks: [] as Risk[] },
            right: { count: 0, exposure: 0, risks: [] as Risk[] },
            symmetrical: { count: 0, exposure: 0, risks: [] as Risk[] },
        };
        const activeThreats = project.risks.filter(r => r.active && r.type === RiskType.THREAT);
        
        for (const risk of activeThreats) {
            const low = risk.costLow;
            const ml = risk.costMostLikely;
            const high = risk.costHigh;
            if (high === low) {
                 analysis.symmetrical.count++;
                 analysis.symmetrical.exposure += ml;
                 continue;
            }
            const leftRange = ml - low;
            const rightRange = high - ml;

            if (leftRange < rightRange) {
                analysis.right.count++;
                analysis.right.exposure += ml;
            } else if (leftRange > rightRange) {
                analysis.left.count++;
                analysis.left.exposure += ml;
            } else {
                analysis.symmetrical.count++;
                analysis.symmetrical.exposure += ml;
            }
        }
        return [
            { type: 'Left-Skewed Threats', ...analysis.left, description: "Threats where the 'Most Likely' cost is closer to the 'High' cost." },
            { type: 'Right-Skewed Threats', ...analysis.right, description: "Threats where the 'Most Likely' cost is closer to the 'Low' cost." },
            { type: 'Symmetrical Threats', ...analysis.symmetrical, description: "Threats where the 'Most Likely' cost is exactly in the middle." }
        ];

    }, [project.risks]);
    
    // Tornado Data Sort based on view
    const sortedTornadoData = useMemo(() => {
        return [...results.tornadoData]
            .map(item => ({ ...item, impact: viewMode === 'CY' ? item.impactCY : item.impactYOE }))
            .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
            .slice(0, 10);
    }, [results.tornadoData, viewMode]);

    // Contributors Data Sort based on view
    const sortedContributors = useMemo(() => {
        return [...results.riskContributions]
            .map(c => ({
                ...c,
                totalCostImpact: viewMode === 'CY' ? c.totalCostImpactCY : c.totalCostImpactYOE,
            }))
            .map(c => ({ ...c, avgCost: c.totalCostImpact / results.iterations }))
            .sort((a, b) => Math.abs(b.totalCostImpact) - Math.abs(a.totalCostImpact))
            .slice(0, 10);
    }, [results.riskContributions, viewMode, results.iterations]);


    const handleBarClick = (data: any) => {
        if (data && data.activePayload && data.activePayload[0] && data.activePayload[0].payload.id) {
            onHighlightRisk(data.activePayload[0].payload.id);
        }
    };

    const handleExportCSV = () => {
        if (!results.rawData) return;
        const header = "Iteration,Total Cost CY,Total Cost YOE,Cost Contingency CY,Cost Contingency YOE,Schedule Contingency,Occurred Risk IDs\n";
        const csvContent = results.rawData.map(row => 
            `${row.iteration},${row.costContingencyCY + results.cy.baseCost},${row.costContingencyYOE + results.yoe.baseCost},${row.costContingencyCY},${row.costContingencyYOE},${row.scheduleContingency},"${row.occurredRiskIds.join(';')}"`
        ).join('\n');
        
        const blob = new Blob([header + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        if (link.href) {
            URL.revokeObjectURL(link.href);
        }
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.setAttribute('download', 'simulation_raw_data.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const paginatedRawData = results.rawData?.slice((rawCurrentPage - 1) * rawItemsPerPage, rawCurrentPage * rawItemsPerPage);
    const totalRawPages = results.rawData ? Math.ceil(results.rawData.length / rawItemsPerPage) : 0;
    
    const p80Cost = baseCost + dataSet.p80Cost;
    const p80Schedule = results.p80Schedule;

    return (
        <div className="space-y-8" id="reporting-dashboard-content">
            <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold text-gray-800">Key Metrics</h3>
                <div className="bg-gray-200 p-1 rounded-lg flex space-x-1">
                    <button 
                        onClick={() => setViewMode('CY')} 
                        className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${viewMode === 'CY' ? 'bg-white shadow text-primary' : 'text-gray-600 hover:bg-gray-300'}`}
                    >
                        Current Year ($)
                    </button>
                    <button 
                        onClick={() => setViewMode('YOE')} 
                        className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${viewMode === 'YOE' ? 'bg-white shadow text-primary' : 'text-gray-600 hover:bg-gray-300'}`}
                    >
                        Year of Expenditure ($)
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <StatCard title={`Total P50 Project Cost (${viewMode})`} value={formatCurrency(baseCost + dataSet.p50Cost)} description="Base Cost + P50 Contingency. Represents a 50% confidence total project cost." />
                <StatCard title={`P50 Contingency (${viewMode})`} value={formatCurrency(dataSet.p50Cost)} description="The required contingency amount to achieve 50% confidence." />
                <StatCard title={`P80 Contingency (${viewMode})`} value={formatCurrency(dataSet.p80Cost)} description="The required contingency amount to achieve 80% confidence." />
                <StatCard title="P50 Schedule Impact" value={formatMonths(results.p50Schedule)} description="The expected (50% confidence) schedule delay from risks." />
                <StatCard title="P80 Schedule Impact" value={formatMonths(results.p80Schedule)} description="The conservative (80% confidence) schedule delay from risks." />
                <StatCard title="Top Cost Driver" value={results.keyMetrics.topCostDriverName} description="Largest contributor to cost overrun." riskId={results.keyMetrics.topCostDriverId} onHighlightRisk={onHighlightRisk}/>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Cost Distribution (Histogram) */}
                <div className="bg-white p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-semibold text-gray-800 mb-4">Cost Histogram ({viewMode})</h3>
                    <div id="cost-distribution-chart-container">
                        <ResponsiveContainer width="100%" height={300}>
                            <BarChart data={dataSet.costDistribution} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis 
                                    dataKey="midpoint" 
                                    type="number"
                                    domain={['auto', 'auto']}
                                    tick={{ fontSize: 12 }} 
                                    tickFormatter={(value) => formatCurrency(value)}
                                    label={{ value: `Cost Contingency (${viewMode})`, position: 'insideBottom', offset: -5 }}
                                />
                                <YAxis 
                                    label={{ value: 'Frequency', angle: -90, position: 'insideLeft', offset: -10, style: {textAnchor: 'middle'} }} 
                                    tick={{ fontSize: 12 }}
                                />
                                <Tooltip 
                                    formatter={(value: number, name: string, props) => [value.toLocaleString(), "Iterations"]}
                                    labelFormatter={(label) => `Range around ${formatCurrency(label)}`}
                                />
                                <Bar dataKey="count" fill="#ef4444" name="Frequency" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
                
                {/* S-Curve (CDF) */}
                <div className="bg-white p-6 rounded-lg shadow-md">
                    <h3 className="text-xl font-semibold text-gray-800 mb-4">Total Cost S-Curve ({viewMode})</h3>
                    <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={sCurveData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis 
                                dataKey="cost" 
                                type="number"
                                domain={['auto', 'auto']}
                                tick={{ fontSize: 12 }}
                                tickFormatter={(val) => formatCurrency(val)}
                                label={{ value: `Total Project Cost (${viewMode})`, position: 'insideBottom', offset: -5 }}
                            />
                            <YAxis 
                                dataKey="percentile" 
                                type="number" 
                                domain={[0, 100]}
                                label={{ value: 'Confidence (Percentile)', angle: -90, position: 'insideLeft', offset: -10, style: {textAnchor: 'middle'} }}
                            />
                            <Tooltip 
                                formatter={(value: number) => value.toFixed(1) + '%'}
                                labelFormatter={(label) => formatCurrencyDetailed(Number(label))}
                            />
                            <Line type="monotone" dataKey="percentile" stroke="#16a34a" dot={false} strokeWidth={2} name="Confidence Level" />
                            <ReferenceLine y={80} stroke="#000000" strokeDasharray="3 3" label="P80" />
                            <ReferenceLine y={50} stroke="#991b1b" strokeDasharray="3 3" label="P50" />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>
            
            {/* Joint Confidence Level (JCL) */}
            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">Joint Confidence Level (JCL) - {viewMode}</h3>
                <p className="text-sm text-gray-500 mb-4">Scatter plot of Cost vs. Schedule outcomes.</p>
                <ResponsiveContainer width="100%" height={400}>
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                        <CartesianGrid />
                        <XAxis 
                            type="number" 
                            dataKey="totalCost" 
                            name="Total Cost" 
                            tickFormatter={formatCurrency} 
                            domain={['auto', 'auto']}
                            label={{ value: `Total Project Cost (${viewMode})`, position: 'insideBottom', offset: -10 }}
                        />
                        <YAxis 
                            type="number" 
                            dataKey="scheduleDelay" 
                            name="Schedule Delay" 
                            unit=" mos" 
                            domain={['auto', 'auto']}
                            label={{ value: 'Schedule Delay (Months)', angle: -90, position: 'insideLeft' }}
                        />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value: any, name: string) => [name === 'Total Cost' ? formatCurrencyDetailed(value) : value.toFixed(1), name]} />
                        <Scatter name="Simulation Iterations" data={jclData} fill="#ef4444" opacity={0.5} />
                        <ReferenceLine x={p80Cost} stroke="#000000" strokeDasharray="3 3" label={{ position: 'top', value: 'P80 Cost' }} />
                        <ReferenceLine y={p80Schedule} stroke="#000000" strokeDasharray="3 3" label={{ position: 'right', value: 'P80 Sched' }} />
                    </ScatterChart>
                </ResponsiveContainer>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">Sensitivity Analysis (Tornado) - {viewMode}</h3>
                <p className="text-sm text-gray-500 mb-4">Top 10 risks by mean cost impact.</p>
                 <div id="tornado-chart-container">
                    <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={sortedTornadoData} layout="vertical" margin={{ top: 5, right: 30, left: 150, bottom: 5 }} onClick={handleBarClick}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis type="number" tickFormatter={formatCurrency} />
                            <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 12 }}/>
                            <Tooltip formatter={(value: number) => [formatCurrency(value), "Mean Impact"]}/>
                            <Legend />
                            <Bar dataKey="impact" name={`Mean Cost Impact (${viewMode})`} className="cursor-pointer">
                                {sortedTornadoData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.impact >= 0 ? '#7f1d1d' : '#16a34a'} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                 </div>
            </div>
            
            <div className="bg-white p-6 rounded-lg shadow-md">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">Top Risk Contributors ({viewMode})</h3>
                 <div className="overflow-x-auto">
                    <table className="min-w-full">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Risk Name</th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Occurrence</th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Avg. Cost Impact</th>
                                <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total Contribution</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {sortedContributors.map(risk => {
                                const isThreat = risk.totalCostImpact >= 0;
                                return (
                                <tr key={risk.id} onClick={() => onHighlightRisk(risk.id)} className="hover:bg-gray-50 cursor-pointer">
                                    <td className="px-4 py-3 text-sm font-medium text-gray-800">{risk.name}</td>
                                    <td className="px-4 py-3 text-sm text-gray-600 text-right">{(risk.occurrenceCount * 100 / results.iterations).toFixed(1)}%</td>
                                    <td className={`px-4 py-3 text-sm text-right font-mono ${isThreat ? 'text-error' : 'text-success'}`}>{formatCurrency(risk.avgCost)}</td>
                                    <td className={`px-4 py-3 text-sm text-right font-mono font-semibold ${isThreat ? 'text-error' : 'text-success'}`}>{formatCurrency(risk.totalCostImpact / results.iterations)}</td>
                                </tr>
                                )
                            })}
                        </tbody>
                    </table>
                 </div>
            </div>

            {/* Advanced View Panel */}
            <div className="bg-gray-50 p-6 rounded-lg shadow-inner mt-8 border">
                <div className="flex justify-between items-center">
                    <h3 className="text-xl font-semibold text-gray-800">Advanced Calculation Breakdown</h3>
                    <button onClick={() => setShowAdvanced(!showAdvanced)} className="text-sm font-medium text-primary hover:underline">
                        {showAdvanced ? 'Hide Advanced Details' : 'Show Advanced Details'}
                    </button>
                </div>
                {showAdvanced && (
                    <div className="mt-4 space-y-8">
                        {/* Contingency Attribution Analysis */}
                        <div>
                            <h4 className="font-semibold text-gray-700">Contingency Attribution Analysis</h4>
                            <div className="mt-2 overflow-x-auto">
                                <table className="min-w-full bg-white border">
                                    <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Component</th>
                                            <th className="px-4 py-2 text-right text-xs font-medium text-gray-600 uppercase">Average Contribution ({viewMode})</th>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Description</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {results.contingencyAttribution?.map(item => {
                                            const contribution = viewMode === 'CY' ? item.averageContributionCY : item.averageContributionYOE;
                                            let contributionColor = 'text-gray-900';
                                            if (contribution < 0) contributionColor = 'text-success';
                                            else if (contribution > 0) contributionColor = 'text-error';

                                            return (
                                                <tr key={item.component}>
                                                    <td className="px-4 py-2 text-sm font-semibold text-gray-800">{item.component}</td>
                                                    <td className={`px-4 py-2 text-sm text-right font-mono ${contributionColor}`}>
                                                        {formatCurrencyDetailed(contribution)}
                                                    </td>
                                                    <td className="px-4 py-2 text-sm text-gray-600">
                                                        {item.description}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Raw Simulation Data Export */}
                        <div className="pt-8 border-t">
                             <div className="flex justify-between items-center">
                                <div>
                                    <h4 className="font-semibold text-gray-700">Raw Simulation Data</h4>
                                    <p className="text-sm text-gray-500">Preview the results of each simulation iteration or export the full dataset.</p>
                                </div>
                                <button
                                    onClick={handleExportCSV}
                                    className="px-4 py-2 bg-primary text-white text-sm font-medium rounded-md hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary"
                                >
                                    Export All Iterations (CSV)
                                </button>
                            </div>
                            <div className="mt-4 overflow-x-auto">
                                <table className="min-w-full bg-white border">
                                     <thead className="bg-gray-100">
                                        <tr>
                                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-600 uppercase">Iteration #</th>
                                            <th className="px-4 py-2 text-right text-xs font-medium text-gray-600 uppercase">Cost Contingency ({viewMode})</th>
                                            <th className="px-4 py-2 text-right text-xs font-medium text-gray-600 uppercase">Schedule Contingency</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {paginatedRawData?.map(row => (
                                            <tr key={row.iteration}>
                                                <td className="px-4 py-2 text-sm text-gray-800">{row.iteration.toLocaleString()}</td>
                                                <td className="px-4 py-2 text-sm text-right font-mono text-gray-900">
                                                    {formatCurrencyDetailed(viewMode === 'CY' ? row.costContingencyCY : row.costContingencyYOE)}
                                                </td>
                                                <td className="px-4 py-2 text-sm text-right font-mono text-gray-900">{formatMonths(row.scheduleContingency)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {totalRawPages > 1 && (
                                     <div className="flex justify-end items-center mt-2 text-sm space-x-2">
                                        <button onClick={() => setRawCurrentPage(p => Math.max(1, p - 1))} disabled={rawCurrentPage === 1} className="px-3 py-1 border rounded-md disabled:opacity-50">Prev</button>
                                        <span>Page {rawCurrentPage} of {totalRawPages}</span>
                                        <button onClick={() => setRawCurrentPage(p => Math.min(totalRawPages, p + 1))} disabled={rawCurrentPage === totalRawPages} className="px-3 py-1 border rounded-md disabled:opacity-50">Next</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ReportingDashboard;