
import React, { useState, useMemo } from 'react';
import { Project, View, RiskType, DependencyType, SimulationResult, Phase, Segment, Risk, SimulationConfig, RiskContribution, Driver, DistributionShape, AnnualMultiplier, MitigationStatus, DEFAULT_RISK_CATEGORIES, MetricsSet } from './types';
import ProjectStructure from './components/ProjectStructure';
import RiskRegister from './components/RiskRegister';
import SimulationRunner from './components/SimulationRunner';
import ReportingDashboard from './components/ReportingDashboard';
import { BuildingLibraryIcon, ShieldExclamationIcon, BeakerIcon, ChartBarIcon, GlobeAltIcon, ArrowDownTrayIcon, BookOpenIcon } from './components/icons';
import DataImporter from './components/DataImporter';
import { parseRiskRegisterCSV } from './utils/csvParser';
import SystemicDrivers from './components/SystemicDrivers';
import { generatePdfReport } from './utils/pdfGenerator';
import Documentation from './components/Documentation';
import { exportProjectToZip, importProjectFromZip } from './utils/projectPersistence';


const sampleProject: Project = {
  id: 'proj_sample_1',
  name: 'Sample: Downtown Bridge Replacement',
  description: 'A sample project demonstrating CSRA capabilities.',
  projectDuration: 5, // years
  escalationRate: 3.5, // 3.5% per year
  riskCategories: [...DEFAULT_RISK_CATEGORIES],
  drivers: [
      { id: 'driver_1', name: 'Market Volatility', description: 'General volatility in material and labor markets.', isTimeBased: false, multiplierLow: 0.95, multiplierMostLikely: 1.0, multiplierHigh: 1.15, annualMultipliers: [] },
      { id: 'driver_2', name: 'Weather Conditions', description: 'Impact of unusually good or bad weather.', isTimeBased: false, multiplierLow: 0.98, multiplierMostLikely: 1.0, multiplierHigh: 1.20, annualMultipliers: [] },
      { 
        id: 'driver_3', 
        name: 'Inflation', 
        description: 'Annual inflation rate uncertainty.', 
        isTimeBased: true, 
        multiplierLow: 1, multiplierMostLikely: 1, multiplierHigh: 1,
        annualMultipliers: [
            { year: 1, low: 1.02, mostLikely: 1.03, high: 1.05 },
            { year: 2, low: 1.025, mostLikely: 1.035, high: 1.06 },
            { year: 3, low: 1.03, mostLikely: 1.04, high: 1.07 },
            { year: 4, low: 1.02, mostLikely: 1.03, high: 1.06 },
            { year: 5, low: 1.015, mostLikely: 1.025, high: 1.05 },
        ]
      },
  ],
  segments: [
      { id: 'seg_1', name: 'Main Span Bridge' },
      { id: 'seg_2', name: 'North Approach' },
      { id: 'seg_3', name: 'South Approach' }
  ],
  phases: [
    // Main Span Phases
    { id: 'phase_1_des', segmentId: 'seg_1', name: 'Design', startDate: '2024-01-15', endDate: '2025-03-31', baseCostLow: 4_800_000, baseCostMostLikely: 5_000_000, baseCostHigh: 5_500_000, designCompletion: 100 },
    { id: 'phase_1_cn', segmentId: 'seg_1', name: 'Construction', startDate: '2025-04-01', endDate: '2027-12-31', baseCostLow: 24_000_000, baseCostMostLikely: 25_000_000, baseCostHigh: 28_000_000, designCompletion: 30, driverId: 'driver_3' },
    
    // North Approach Phases
    { id: 'phase_2_rw', segmentId: 'seg_2', name: 'Right of Way', startDate: '2024-06-01', endDate: '2025-01-31', baseCostLow: 2_200_000, baseCostMostLikely: 2_500_000, baseCostHigh: 3_000_000, designCompletion: 100 },
    { id: 'phase_2_cn', segmentId: 'seg_2', name: 'Construction', startDate: '2025-06-01', endDate: '2026-06-01', baseCostLow: 9_000_000, baseCostMostLikely: 10_000_000, baseCostHigh: 12_000_000, designCompletion: 60, driverId: 'driver_1' },
    
    // South Approach Phases
    { id: 'phase_3_cn', segmentId: 'seg_3', name: 'Construction', startDate: '2025-08-01', endDate: '2026-08-01', baseCostLow: 9_000_000, baseCostMostLikely: 10_000_000, baseCostHigh: 12_000_000, designCompletion: 60, driverId: 'driver_1' },
  ],
  risks: [
    {
        id: 'risk_1',
        name: 'Unexpected Geotechnical Conditions',
        status: 'Active',
        owner: 'Lead Engineer (Geotech)',
        mitigationStatus: MitigationStatus.ACTIVE,
        category: 'Construction',
        description: 'Poor soil quality discovered during foundation work requires deeper piles and ground improvement.',
        response: 'Allocate budget for advanced geotechnical investigation and have a contingency plan for ground improvement.',
        type: RiskType.THREAT,
        costLow: 500000, costMostLikely: 1200000, costHigh: 2500000,
        scheduleType: RiskType.THREAT,
        scheduleLow: 2, scheduleMostLikely: 4, scheduleHigh: 8,
        probability: 0.30,
        active: true,
        dependencyType: DependencyType.INDEPENDENT,
        driverId: 'driver_2',
        segmentId: 'seg_1', // Linked to Main Span
    },
    {
        id: 'risk_2',
        name: 'Steel Price Volatility',
        status: 'Active',
        owner: 'Procurement Mgr',
        mitigationStatus: MitigationStatus.MONITORED,
        category: 'Construction',
        description: 'Global market fluctuations cause a significant increase in the price of structural steel.',
        response: 'Lock in prices with suppliers early or hedge against price increases using financial instruments.',
        type: RiskType.THREAT,
        costLow: 1000000, costMostLikely: 2000000, costHigh: 4000000,
        scheduleType: RiskType.NONE,
        scheduleLow: 0, scheduleMostLikely: 0, scheduleHigh: 0,
        probability: 0.50,
        active: true,
        dependencyType: DependencyType.INDEPENDENT,
        driverId: 'driver_1',
        segmentId: 'seg_1',
    },
    {
        id: 'risk_3',
        name: 'Permitting Delays',
        status: 'Active',
        owner: 'Env Compliance Lead',
        mitigationStatus: MitigationStatus.ACTIVE,
        category: 'Environmental',
        description: 'Environmental permit approvals from regulatory agencies take longer than anticipated.',
        response: 'Engage with agencies early and hire permitting specialists to expedite the process.',
        type: RiskType.THREAT,
        costLow: 200000, costMostLikely: 400000, costHigh: 1000000,
        scheduleType: RiskType.THREAT,
        scheduleLow: 1, scheduleMostLikely: 3, scheduleHigh: 6,
        probability: 0.25,
        active: true,
        dependencyType: DependencyType.INDEPENDENT,
    },
    {
        id: 'risk_4',
        name: 'Favorable Weather Conditions',
        status: 'Active',
        owner: 'Construction Mgr',
        mitigationStatus: MitigationStatus.PROPOSED,
        category: 'Schedule',
        description: 'An unusually mild winter allows for an extended construction season, accelerating foundation work.',
        response: 'Have crews and materials ready to capitalize on the extended working period.',
        type: RiskType.OPPORTUNITY,
        costLow: 150000, costMostLikely: 250000, costHigh: 400000,
        scheduleType: RiskType.OPPORTUNITY,
        scheduleLow: 1, scheduleMostLikely: 1.5, scheduleHigh: 2,
        probability: 0.20,
        active: true,
        dependencyType: DependencyType.INDEPENDENT,
        segmentId: 'seg_2',
    },
     {
        id: 'risk_5',
        name: 'Catastrophic Crane Failure',
        status: 'Active',
        owner: 'Safety Director',
        mitigationStatus: MitigationStatus.ACTIVE,
        category: 'Construction',
        description: 'A major equipment failure (e.g., main crane collapse) occurs on site.',
        response: 'Strict maintenance and inspection protocols. Redundant lift planning.',
        type: RiskType.THREAT,
        costLow: 5000000, costMostLikely: 10000000, costHigh: 15000000,
        scheduleType: RiskType.THREAT,
        scheduleLow: 6, scheduleMostLikely: 9, scheduleHigh: 12,
        probability: 0.05,
        active: true,
        dependencyType: DependencyType.INDEPENDENT,
        segmentId: 'seg_1',
    },
     {
        id: 'risk_6',
        name: 'Secondary Damage from Crane Failure',
        status: 'Active',
        owner: 'Safety Director',
        mitigationStatus: MitigationStatus.ACTIVE,
        category: 'Construction',
        description: 'The crane failure also damages a completed section of the bridge, requiring rework.',
        response: 'Included in the response for the primary crane failure event.',
        type: RiskType.THREAT,
        costLow: 2000000, costMostLikely: 4000000, costHigh: 6000000,
        scheduleType: RiskType.THREAT,
        scheduleLow: 3, scheduleMostLikely: 4, scheduleHigh: 6,
        probability: 1.0,
        active: true,
        dependencyType: DependencyType.MUTUALLY_INCLUSIVE,
        dependentRiskId: 'risk_5',
        segmentId: 'seg_1',
    },
  ]
};

const runSimulation = (project: Project, config: SimulationConfig): SimulationResult => {
    // --- START: Random Number Generation Helpers ---
    const randomNormal = (): number => {
        let u1 = 0, u2 = 0;
        while (u1 === 0) u1 = Math.random();
        while (u2 === 0) u2 = Math.random();
        return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    };

    const randomGamma = (alpha: number): number => {
        if (alpha <= 0) return NaN;
        if (alpha < 1) {
            const e = Math.E;
            while (true) {
                const p = Math.random() * (e + alpha) / e;
                if (p > 1) {
                    const y = -Math.log((e + alpha - p * e) / alpha);
                    if (Math.random() <= Math.pow(y, alpha - 1)) return y;
                } else {
                    const y = Math.pow(p, 1 / alpha);
                    if (Math.random() <= Math.exp(-y)) return y;
                }
            }
        }
        const d = alpha - 1 / 3;
        const c = 1 / Math.sqrt(9 * d);
        let x, v, u;
        while (true) {
            do {
                x = randomNormal();
                v = 1 + c * x;
            } while (v <= 0);
            v = v * v * v;
            u = Math.random();
            if (u < 1 - 0.0331 * x * x * x * x) return d * v;
            if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
        }
    };

    const randomBeta = (alpha: number, beta: number): number => {
        const ga = randomGamma(alpha);
        const gb = randomGamma(beta);
        return (ga + gb === 0) ? 0 : ga / (ga + gb);
    };
    // --- END: Random Number Generation Helpers ---

    const { iterations, distributionShape } = config;
    const activeRisks = project.risks.filter(r => r.active);
    
    // Result Storage
    const costResultsCY: number[] = [];
    const costResultsYOE: number[] = [];
    const scheduleResults: number[] = [];
    const rawData: SimulationResult['rawData'] = [];
    
    const riskContributions = new Map<string, RiskContribution>();
    activeRisks.forEach(r => riskContributions.set(r.id, { id: r.id, name: r.name, occurrenceCount: 0, totalCostImpactCY: 0, totalCostImpactYOE: 0, totalScheduleImpact: 0 }));

    const getPertOrBetaRandom = (low: number, mostLikely: number, high: number, gamma: number) => {
        if (low > high) [low, high] = [high, low];
        if (mostLikely < low || mostLikely > high) mostLikely = (low + high) / 2;
        if (low === high) return low;

        const range = high - low;
        if (range === 0) return low;
        
        const alpha = 1 + gamma * (mostLikely - low) / range;
        const beta = 1 + gamma * (high - mostLikely) / range;
        
        return low + randomBeta(alpha, beta) * range;
    };

    const getTriangularRandom = (low: number, mostLikely: number, high: number) => {
        if (low > high) [low, high] = [high, low];
        if (mostLikely < low || mostLikely > high) mostLikely = (low + high) / 2;
        if (low === high) return low;

        const f = (mostLikely - low) / (high - low);
        const u = Math.random();
        if (u < f) {
            return low + Math.sqrt(u * (mostLikely - low) * (high - low));
        } else {
            return high - Math.sqrt((1 - u) * (high - low) * (high - mostLikely));
        }
    };
    
    const getRandom = (low: number, ml: number, high: number) => {
        if (distributionShape === DistributionShape.PERT) {
            return getPertOrBetaRandom(low, ml, high, 4.0);
        }
        if (distributionShape === DistributionShape.BETA_GENERAL) {
            return getPertOrBetaRandom(low, ml, high, config.gamma || 4.0);
        }
        return getTriangularRandom(low, ml, high);
    }

    // Cost Items are now Phases (Level 2)
    const baseCostItems = project.phases;
    const projectDurationYears = project.projectDuration || 1;
    const annualEscalation = (project.escalationRate || 0) / 100;

    // --- Time & Escalation Pre-Calculations ---
    const timestamps = project.phases.map(p => new Date(p.startDate).getTime());
    const projectStartDate = timestamps.length > 0 ? new Date(Math.min(...timestamps)) : new Date();
    
    // Helper: Get Years from Project Start for a given Date
    const getYearsFromStart = (date: Date): number => {
        const diffMs = date.getTime() - projectStartDate.getTime();
        return Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 365.25));
    };

    // Calculate Planned Project Finish
    const finishTimestamps = project.phases.map(p => new Date(p.endDate).getTime());
    const plannedProjectFinishTimestamp = finishTimestamps.length > 0 ? Math.max(...finishTimestamps) : new Date().getTime();
    const plannedDurationMonths = (plannedProjectFinishTimestamp - projectStartDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44);

    // Pre-calculate Time Multipliers for items (Drivers) and Midpoint Escalation Factors
    const itemTimeData = new Map<string, { yearIndices: number[], escalationFactor: number }>(); 

    for (const item of baseCostItems) {
        const startDate = new Date(item.startDate);
        const endDate = new Date(item.endDate);
        
        // Driver Time Indices
        const durationMonths = Math.max(1, (endDate.getFullYear() - startDate.getFullYear()) * 12 + endDate.getMonth() - startDate.getMonth());
        const yearIndices: number[] = [];
        for (let m = 0; m < durationMonths; m++) {
            const currentMonthDate = new Date(startDate);
            currentMonthDate.setMonth(currentMonthDate.getMonth() + m);
            const years = getYearsFromStart(currentMonthDate);
            const yearIndex = Math.floor(years);
            yearIndices.push(Math.min(yearIndex, projectDurationYears - 1));
        }
        
        // Escalation Factor (Applied to midpoint of phase)
        const midPointTime = new Date((startDate.getTime() + endDate.getTime()) / 2);
        const yearsToMidpoint = getYearsFromStart(midPointTime);
        const escalationFactor = Math.pow(1 + annualEscalation, yearsToMidpoint);

        itemTimeData.set(item.id, { yearIndices, escalationFactor });
    }

    // Pre-calculate Risk Timing
    // If linked to phase: use phase midpoint. If not: use project midpoint (half duration).
    const projectMidPointYears = projectDurationYears / 2;
    const riskEscalationFactors = new Map<string, number>(); // riskId -> factor

    activeRisks.forEach(risk => {
        let yearsToOccurrence = projectMidPointYears;
        
        if (risk.segmentId) {
            // Find matching phase (Segment + Category)
            const targetPhase = project.phases.find(p => p.segmentId === risk.segmentId && p.name === risk.category);
            if (targetPhase) {
                const start = new Date(targetPhase.startDate);
                const end = new Date(targetPhase.endDate);
                const mid = new Date((start.getTime() + end.getTime()) / 2);
                yearsToOccurrence = getYearsFromStart(mid);
            }
        }
        const factor = Math.pow(1 + annualEscalation, yearsToOccurrence);
        riskEscalationFactors.set(risk.id, factor);
    });

    // --- Deterministic Base Cost Calculation (Pre-Sim) ---
    // We need ProjectBaseCost (CY) and ProjectBaseCost (YOE) to calculate contingencies
    const projectBaseCostCY_ML = baseCostItems.reduce((sum, item) => sum + item.baseCostMostLikely, 0);
    const projectBaseCostYOE_ML = baseCostItems.reduce((sum, item) => {
        const factor = itemTimeData.get(item.id)?.escalationFactor || 1;
        return sum + (item.baseCostMostLikely * factor);
    }, 0);


    // --- SIMULATION LOOP ---
    for (let i = 0; i < iterations; i++) {
        // Level 1: Simulate Systemic Drivers
        const driverOutcomes = new Map<string, number | number[]>();
        for (const driver of project.drivers) {
            if (driver.isTimeBased) {
                const annualValues = driver.annualMultipliers.map(am => getRandom(am.low, am.mostLikely, am.high));
                driverOutcomes.set(driver.id, annualValues);
            } else {
                const multiplier = getRandom(driver.multiplierLow, driver.multiplierMostLikely, driver.multiplierHigh);
                driverOutcomes.set(driver.id, multiplier);
            }
        }

        // Level 2: Simulate Base Cost Uncertainty
        let currentBaseCostCY = 0;
        let currentBaseCostYOE = 0;

        for (const item of baseCostItems) {
            const completion = Math.max(0, Math.min(100, item.designCompletion)) / 100;
            let { baseCostLow: low, baseCostMostLikely: ml, baseCostHigh: high } = item;

            if (completion < 1) {
                const uncertaintyFactor = 1 + (1.5 * (1 - completion));
                low = ml - ((ml - low) * uncertaintyFactor);
                high = ml + ((high - ml) * uncertaintyFactor);
            }
            
            let itemCostCY = getRandom(low, ml, high);

            // Apply Systemic Drivers
            if (item.driverId && driverOutcomes.has(item.driverId)) {
                const driverOutcome = driverOutcomes.get(item.driverId)!;
                if (Array.isArray(driverOutcome)) { 
                    const timeData = itemTimeData.get(item.id);
                    const yearIndices = timeData?.yearIndices || [0];
                    const monthlyCost = itemCostCY / Math.max(1, yearIndices.length);
                    let adjustedCost = 0;
                    for (const yearIndex of yearIndices) {
                        const multiplier = driverOutcome[yearIndex] ?? driverOutcome[driverOutcome.length - 1] ?? 1.0;
                        adjustedCost += monthlyCost * multiplier;
                    }
                    itemCostCY = adjustedCost;
                } else { 
                    itemCostCY *= driverOutcome;
                }
            }
            
            // Apply Escalation for YOE
            const escalationFactor = itemTimeData.get(item.id)?.escalationFactor || 1;
            
            currentBaseCostCY += itemCostCY;
            currentBaseCostYOE += (itemCostCY * escalationFactor);
        }

        // Level 3: Simulate Event-based Contingencies
        let currentRiskCostCY = 0;
        let currentRiskCostYOE = 0;
        
        const phaseDelays = new Map<string, number>(); // phaseId -> months delay
        let globalDelay = 0; 
        const occurredRisks = new Set<string>();

        for (const risk of activeRisks) {
            let triggered = false;
            let probability = risk.probability;

            if (risk.driverId && driverOutcomes.has(risk.driverId)) {
                const driverOutcome = driverOutcomes.get(risk.driverId)!;
                if (Array.isArray(driverOutcome)) {
                    const avgMultiplier = driverOutcome.reduce((a, b) => a + b, 0) / driverOutcome.length;
                    probability *= avgMultiplier;
                } else {
                    probability *= driverOutcome;
                }
            }

            if (risk.dependencyType === DependencyType.MUTUALLY_INCLUSIVE && risk.dependentRiskId && occurredRisks.has(risk.dependentRiskId)) {
                triggered = true;
            } else if (Math.random() < probability) {
                triggered = true;
            }

            if (triggered) {
                occurredRisks.add(risk.id);
                const contribution = riskContributions.get(risk.id)!;
                contribution.occurrenceCount++;
                
                if (risk.type !== RiskType.NONE) {
                    const costLow = Math.abs(risk.costLow);
                    const costML = Math.abs(risk.costMostLikely);
                    const costHigh = Math.abs(risk.costHigh);

                    if (costHigh > 0) {
                        const costImpact = getRandom(costLow, costML, costHigh);
                        const signedCostImpact = risk.type === RiskType.THREAT ? costImpact : -costImpact;
                        
                        // YOE Calculation
                        const escFactor = riskEscalationFactors.get(risk.id) || 1;
                        const signedCostImpactYOE = signedCostImpact * escFactor;

                        currentRiskCostCY += signedCostImpact;
                        currentRiskCostYOE += signedCostImpactYOE;
                        
                        contribution.totalCostImpactCY += signedCostImpact;
                        contribution.totalCostImpactYOE += signedCostImpactYOE;
                    }
                }

                if (risk.scheduleType !== RiskType.NONE) {
                    const scheduleLow = Math.abs(risk.scheduleLow);
                    const scheduleML = Math.abs(risk.scheduleMostLikely);
                    const scheduleHigh = Math.abs(risk.scheduleHigh);

                    if (scheduleHigh > 0) {
                        const scheduleImpact = getRandom(scheduleLow, scheduleML, scheduleHigh);
                        const signedScheduleImpact = risk.scheduleType === RiskType.THREAT ? scheduleImpact : -scheduleImpact;
                        
                        contribution.totalScheduleImpact += signedScheduleImpact;

                        if (risk.segmentId) {
                            const targetPhase = project.phases.find(p => p.segmentId === risk.segmentId && p.name === risk.category);
                            if (targetPhase) {
                                const current = phaseDelays.get(targetPhase.id) || 0;
                                phaseDelays.set(targetPhase.id, current + signedScheduleImpact);
                            } else {
                                globalDelay += signedScheduleImpact;
                            }
                        } else {
                            globalDelay += signedScheduleImpact;
                        }
                    }
                }
            }
        }

        // Schedule Contingency Calculation
        let simulatedMaxFinish = 0;
        project.phases.forEach(phase => {
            const phaseEnd = new Date(phase.endDate);
            const specificDelay = phaseDelays.get(phase.id) || 0;
            const newEnd = new Date(phaseEnd);
            newEnd.setMonth(newEnd.getMonth() + specificDelay);
            if (newEnd.getTime() > simulatedMaxFinish) simulatedMaxFinish = newEnd.getTime();
        });
        
        if (project.phases.length === 0) {
            simulatedMaxFinish = plannedProjectFinishTimestamp; 
        }

        const simulatedDurationMonths = (simulatedMaxFinish - projectStartDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44);
        const criticalPathDelay = simulatedDurationMonths - plannedDurationMonths;
        const currentRiskScheduleContingency = criticalPathDelay + globalDelay;

        // Calculate Contingencies relative to their respective base costs
        const baseCostContingencyCY = currentBaseCostCY - projectBaseCostCY_ML;
        const baseCostContingencyYOE = currentBaseCostYOE - projectBaseCostYOE_ML;

        const totalCostContingencyCY = baseCostContingencyCY + currentRiskCostCY;
        const totalCostContingencyYOE = baseCostContingencyYOE + currentRiskCostYOE;

        costResultsCY.push(totalCostContingencyCY);
        costResultsYOE.push(totalCostContingencyYOE);
        scheduleResults.push(currentRiskScheduleContingency);
        
        rawData.push({
            iteration: i + 1,
            costContingencyCY: totalCostContingencyCY,
            costContingencyYOE: totalCostContingencyYOE,
            scheduleContingency: currentRiskScheduleContingency,
            occurredRiskIds: Array.from(occurredRisks),
        });
    }
    
    // Sort Results
    costResultsCY.sort((a, b) => a - b);
    costResultsYOE.sort((a, b) => a - b);
    scheduleResults.sort((a, b) => a - b);

    const getPercentile = (data: number[], p: number) => data[Math.floor(iterations * p / 100)];

    // Helper to generate metrics object (CY vs YOE)
    const generateMetrics = (data: number[], baseCostML: number): MetricsSet => {
        const sum = data.reduce((a, b) => a + b, 0);
        const mean = sum / iterations;
        const sqDiff = data.map(val => Math.pow(val - mean, 2));
        const avgSqDiff = sqDiff.reduce((a, b) => a + b, 0) / (iterations > 1 ? iterations - 1 : 1);
        const stdDev = Math.sqrt(avgSqDiff);
        
        const percentiles = [10, 20, 30, 40, 50, 60, 70, 80, 90, 95].map(p => ({ percentile: p, value: getPercentile(data, p) }));
        
        const binCount = 50; // slightly coarser binning
        const minVal = data[0];
        const maxVal = data[iterations - 1];
        const binSize = (maxVal - minVal) / binCount || 1;
        const distribution = Array.from({ length: binCount }, (_, i) => {
            const rangeStart = minVal + i * binSize;
            return {
                midpoint: rangeStart + binSize / 2,
                range: `$${(rangeStart/1_000_000).toFixed(1)}M`,
                count: 0
            };
        });
        data.forEach(val => {
            const binIndex = Math.min(binCount - 1, Math.floor((val - minVal) / binSize));
            if(distribution[binIndex]) distribution[binIndex].count++;
        });

        return {
            baseCost: baseCostML,
            p50Cost: getPercentile(data, 50),
            p80Cost: getPercentile(data, 80),
            meanCost: mean,
            stdDevCost: stdDev,
            costPercentiles: percentiles,
            costDistribution: distribution
        };
    };

    const metricsCY = generateMetrics(costResultsCY, projectBaseCostCY_ML);
    const metricsYOE = generateMetrics(costResultsYOE, projectBaseCostYOE_ML);
    
    // Schedule Metrics
    const schedulePercentiles = [10, 20, 30, 40, 50, 60, 70, 80, 90, 95].map(p => ({ percentile: p, value: getPercentile(scheduleResults, p) }));

    const finalContributions = Array.from(riskContributions.values());
    const tornadoData = finalContributions.map(r => ({
        id: r.id,
        name: r.name,
        impactCY: r.totalCostImpactCY / iterations,
        impactYOE: r.totalCostImpactYOE / iterations
    }));
    
    const topCostDriver = [...finalContributions].sort((a,b) => Math.abs(b.totalCostImpactCY) - Math.abs(a.totalCostImpactCY))[0];
    const topScheduleDriver = [...finalContributions].sort((a,b) => Math.abs(b.totalScheduleImpact) - Math.abs(a.totalScheduleImpact))[0];

    // Calculate total average risk cost for attribution
    const totalAvgRiskCostCY = finalContributions.reduce((s, r) => s + r.totalCostImpactCY, 0) / iterations;
    const totalAvgRiskCostYOE = finalContributions.reduce((s, r) => s + r.totalCostImpactYOE, 0) / iterations;

    const contingencyAttribution = [
        {
            component: 'Base Cost Uncertainty',
            averageContributionCY: metricsCY.meanCost - totalAvgRiskCostCY,
            averageContributionYOE: metricsYOE.meanCost - totalAvgRiskCostYOE,
            description: 'Impact from the variation within the base estimate ranges.'
        },
        {
            component: 'Event-based Risks',
            averageContributionCY: totalAvgRiskCostCY,
            averageContributionYOE: totalAvgRiskCostYOE,
            description: 'Net impact from discrete risk events.'
        }
    ];

    return {
        iterations,
        config,
        schedulePercentiles,
        p50Schedule: getPercentile(scheduleResults, 50),
        p80Schedule: getPercentile(scheduleResults, 80),
        cy: metricsCY,
        yoe: metricsYOE,
        tornadoData,
        riskContributions: finalContributions,
        rawData,
        contingencyAttribution,
        keyMetrics: {
            topCostDriverName: topCostDriver?.name || 'N/A',
            topCostDriverId: topCostDriver?.id || '',
            topScheduleDriverName: topScheduleDriver?.name || 'N/A',
            topScheduleDriverId: topScheduleDriver?.id || '',
        }
    };
};

const Sidebar: React.FC<{ activeView: View; setActiveView: (view: View) => void }> = ({ activeView, setActiveView }) => {
    const navItems = [
        { view: View.PROJECT_STRUCTURE, icon: <BuildingLibraryIcon className="w-5 h-5" /> },
        { view: View.RISK_REGISTER, icon: <ShieldExclamationIcon className="w-5 h-5" /> },
        { view: View.SYSTEMIC_DRIVERS, icon: <GlobeAltIcon className="w-5 h-5" /> },
        { view: View.SIMULATION, icon: <BeakerIcon className="w-5 h-5" /> },
        { view: View.REPORTING, icon: <ChartBarIcon className="w-5 h-5" /> },
        { view: View.DOCUMENTATION, icon: <BookOpenIcon className="w-5 h-5" /> },
    ];

    return (
        <div className="w-64 bg-neutral text-white flex flex-col">
            <div className="p-6 text-2xl font-bold border-b border-gray-700">
                CSRA Tool
            </div>
            <nav className="flex-1 p-4 space-y-2">
                {navItems.map(item => (
                    <button
                        key={item.view}
                        onClick={() => setActiveView(item.view)}
                        className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-colors duration-200 ${
                            activeView === item.view
                                ? 'bg-primary text-white'
                                : 'text-gray-300 hover:bg-gray-700 hover:text-white'
                        }`}
                    >
                        {item.icon}
                        <span>{item.view}</span>
                    </button>
                ))}
            </nav>
        </div>
    );
};

export default function App() {
  const [activeView, setActiveView] = useState<View>(View.PROJECT_STRUCTURE);
  const [project, setProject] = useState<Project>(sampleProject);
  const [isLoading, setIsLoading] = useState(false);
  const [simulationResults, setSimulationResults] = useState<SimulationResult | null>(null);
  const [highlightedRiskId, setHighlightedRiskId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleViewChange = (view: View) => {
    if (activeView === View.RISK_REGISTER && view !== View.RISK_REGISTER) {
      setHighlightedRiskId(null);
    }
    setActiveView(view);
  };

  const handleImportRiskCSV = (csvData: string) => {
    try {
        const { risks, segments, phases } = parseRiskRegisterCSV(csvData, project.riskCategories);
        setProject(p => ({
            ...p,
            id: `proj_${Date.now()}`,
            name: "Imported Project",
            description: "Data imported from Risk Register CSV.",
            segments,
            phases,
            risks,
            drivers: p.drivers,
        }));
        handleViewChange(View.RISK_REGISTER);
    } catch (error) {
        console.error("Failed to parse CSV:", error);
        alert("There was an error parsing the CSV file. Please check the console for details.");
    }
  };

  const handleImportProjectZip = async (zipData: ArrayBuffer) => {
    try {
        const importedProject = await importProjectFromZip(zipData);
        setProject(importedProject);
        // Reset simulation results as input data changed
        setSimulationResults(null);
        alert(`Successfully imported configuration for project: ${importedProject.name}`);
        handleViewChange(View.PROJECT_STRUCTURE);
    } catch (error) {
        console.error("Failed to import ZIP:", error);
        alert("Failed to import project configuration. Ensure the ZIP file is valid.");
    }
  };

  const handleProjectUpdate = (field: keyof Project, value: any) => {
     setProject(p => {
        const newProject = { ...p, [field]: value };
        if (field === 'projectDuration') {
            const newDuration = Number(value) || 1;
            newProject.drivers = newProject.drivers.map(d => {
                if (!d.isTimeBased) return d;
                const newMultipliers: AnnualMultiplier[] = [];
                const existingMap = new Map(d.annualMultipliers.map(am => [am.year, am]));

                for (let i = 1; i <= newDuration; i++) {
                    if (existingMap.has(i)) {
                        newMultipliers.push(existingMap.get(i)!);
                    } else {
                        newMultipliers.push({ year: i, low: 1.0, mostLikely: 1.0, high: 1.0 });
                    }
                }
                return { ...d, annualMultipliers: newMultipliers };
            });
        }
        return newProject;
     });
  };

  const handleSegmentUpdate = (segmentId: string, field: keyof Segment, value: any) => {
      setProject(prevProject => ({
          ...prevProject,
          segments: prevProject.segments.map(s => s.id === segmentId ? { ...s, [field]: value } : s)
      }));
  };

  const handleAddSegment = () => {
    const newSegment: Segment = {
        id: `seg_${Date.now()}`,
        name: 'New Segment',
    };
    setProject(p => ({ ...p, segments: [...p.segments, newSegment] }));
  };

  const handleDeleteSegment = (segmentId: string) => {
    setProject(p => ({
        ...p,
        segments: p.segments.filter(s => s.id !== segmentId),
        phases: p.phases.filter(ph => ph.segmentId !== segmentId),
        risks: p.risks.map(r => r.segmentId === segmentId ? { ...r, segmentId: undefined } : r)
    }));
  };

  const handlePhaseUpdate = (phaseId: string, field: keyof Phase, value: any) => {
    setProject(prevProject => ({
        ...prevProject,
        phases: prevProject.phases.map(p => p.id === phaseId ? { ...p, [field]: (['baseCostLow', 'baseCostMostLikely', 'baseCostHigh', 'designCompletion'].includes(field as string)) ? Number(value) : value } : p)
    }));
  };
  
  const handleAddPhase = (segmentId: string) => {
    const newPhase: Phase = {
        id: `phase_${Date.now()}`,
        segmentId: segmentId,
        name: project.riskCategories[0] || 'New Phase',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
        baseCostLow: 0,
        baseCostMostLikely: 0,
        baseCostHigh: 0,
        designCompletion: 100,
    };
    setProject(p => ({ ...p, phases: [...p.phases, newPhase] }));
  };

  const handleDeletePhase = (phaseId: string) => {
    setProject(p => ({
        ...p,
        phases: p.phases.filter(phase => phase.id !== phaseId),
    }));
  };

  const handleRiskUpdate = (riskId: string, field: keyof Risk, value: any) => {
      setProject(prevProject => ({
          ...prevProject,
          risks: prevProject.risks.map(r => {
              if (r.id === riskId) {
                  const updatedRisk = { ...r, [field]: value };
                  const numericFields: (keyof Risk)[] = ['probability', 'costLow', 'costMostLikely', 'costHigh', 'scheduleLow', 'scheduleMostLikely', 'scheduleHigh'];
                  if (numericFields.includes(field as keyof Risk)) {
                      (updatedRisk as any)[field] = Number(value) || 0;
                  }
                  return updatedRisk;
              }
              return r;
          })
      }));
  };
  
  const handleAddRisk = () => {
    const newRisk: Risk = {
        id: `risk_${project.risks.length + 1}`,
        name: 'New Risk Event',
        status: 'Active',
        mitigationStatus: MitigationStatus.PROPOSED,
        owner: '',
        category: project.riskCategories[0] || 'Construction',
        description: '',
        response: '',
        type: RiskType.THREAT,
        scheduleType: RiskType.NONE,
        probability: 0.1,
        costLow: 0,
        costMostLikely: 0,
        costHigh: 0,
        scheduleLow: 0,
        scheduleMostLikely: 0,
        scheduleHigh: 0,
        active: true,
        dependencyType: DependencyType.INDEPENDENT,
    };
    setProject(p => ({ ...p, risks: [...p.risks, newRisk] }));
  };

  const handleDeleteRisk = (riskId: string) => {
    setProject(p => ({
        ...p,
        risks: p.risks.filter(r => r.id !== riskId),
    }));
  };

  const handleDriverUpdate = (driverId: string, field: keyof Driver, value: any) => {
    setProject(p => ({
        ...p,
        drivers: p.drivers.map(d => {
            if (d.id !== driverId) return d;
            
            let updatedDriver = { ...d, [field]: value };

            if (field === 'isTimeBased') {
                if (value === true) {
                    const newMultipliers: AnnualMultiplier[] = [];
                    for (let i = 1; i <= p.projectDuration; i++) {
                        newMultipliers.push({
                            year: i,
                            low: d.multiplierLow,
                            mostLikely: d.multiplierMostLikely,
                            high: d.multiplierHigh,
                        });
                    }
                    updatedDriver.annualMultipliers = newMultipliers;
                }
            } else if (field.startsWith('multiplier')) {
                 (updatedDriver as any)[field] = Number(value);
            }

            return updatedDriver;
        })
    }));
  };

  const handleAddDriver = () => {
      const newDriver: Driver = {
          id: `driver_${Date.now()}`,
          name: 'New Systemic Driver',
          description: '',
          isTimeBased: false,
          multiplierLow: 1.0,
          multiplierMostLikely: 1.0,
          multiplierHigh: 1.0,
          annualMultipliers: [],
      };
      setProject(p => ({ ...p, drivers: [...p.drivers, newDriver]}));
  };

  const handleDeleteDriver = (driverId: string) => {
      setProject(p => ({
          ...p,
          drivers: p.drivers.filter(d => d.id !== driverId),
          phases: p.phases.map(ph => ph.driverId === driverId ? { ...ph, driverId: undefined } : ph),
          risks: p.risks.map(r => r.driverId === driverId ? { ...r, driverId: undefined } : r),
      }));
  };

  const handleRunSimulation = (config: SimulationConfig) => {
    setIsLoading(true);
    setSimulationResults(null);
    setTimeout(() => {
        const results = runSimulation(project, config);
        setSimulationResults(results);
        setIsLoading(false);
        handleViewChange(View.REPORTING);
    }, 50);
  };

  const handleHighlightRisk = (riskId: string) => {
    setHighlightedRiskId(riskId);
    setActiveView(View.RISK_REGISTER);
  };

  const handleExportPdf = async () => {
    if (!simulationResults) {
        alert("Please run a simulation before exporting a report.");
        return;
    }
    if (activeView !== View.REPORTING) {
        setActiveView(View.REPORTING);
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    setIsExportingPdf(true);
    try {
        await generatePdfReport(project);
    } catch (error) {
        console.error("Failed to generate PDF report:", error);
        alert("An error occurred while generating the PDF. Please check the console.");
    } finally {
        setIsExportingPdf(false);
    }
  };

  const handleExportConfig = async () => {
      try {
          await exportProjectToZip(project);
      } catch (error) {
          console.error("Failed to export config:", error);
          alert("Failed to export configuration.");
      }
  };

  const totalBaseCost = useMemo(() => {
    return project.phases.reduce((sum, phase) => sum + (Number(phase.baseCostMostLikely) || 0), 0);
  }, [project.phases]);

  const renderContent = () => {
    switch (activeView) {
      case View.PROJECT_STRUCTURE:
        return (
          <ProjectStructure
            project={project}
            onSegmentUpdate={handleSegmentUpdate}
            onPhaseUpdate={handlePhaseUpdate}
            onAddSegment={handleAddSegment}
            onDeleteSegment={handleDeleteSegment}
            onAddPhase={handleAddPhase}
            onDeletePhase={handleDeletePhase}
            onUpdateProject={handleProjectUpdate}
          />
        );
      case View.RISK_REGISTER:
        return (
          <RiskRegister
            project={project}
            onRiskUpdate={handleRiskUpdate}
            onAddRisk={handleAddRisk}
            onDeleteRisk={handleDeleteRisk}
            highlightedRiskId={highlightedRiskId}
            onClearHighlight={() => setHighlightedRiskId(null)}
          />
        );
      case View.SYSTEMIC_DRIVERS:
          return (
              <SystemicDrivers
                project={project}
                onDriverUpdate={handleDriverUpdate}
                onAddDriver={handleAddDriver}
                onDeleteDriver={handleDeleteDriver}
              />
          );
      case View.SIMULATION:
        return (
          <SimulationRunner
            onRunSimulation={handleRunSimulation}
            isLoading={isLoading}
          />
        );
      case View.REPORTING:
        return (
          <ReportingDashboard
            results={simulationResults}
            project={project}
            onHighlightRisk={handleHighlightRisk}
          />
        );
      case View.DOCUMENTATION:
        return <Documentation />;
      default:
        return <div>Select a view from the sidebar.</div>;
    }
  };

  return (
    <div className="flex h-screen bg-base-100 font-sans">
      <Sidebar activeView={activeView} setActiveView={handleViewChange} />
      <main className="flex-1 p-8 overflow-y-auto">
        <header className="mb-8 flex justify-between items-start">
            <div>
                <h1 className="text-3xl font-bold text-gray-900">{project.name}</h1>
                <div className="flex items-center space-x-6 mt-2 text-gray-600">
                    <span>{project.description}</span>
                    {project.id && (
                        <>
                        <span className="w-px h-5 bg-gray-300"></span>
                        <span>
                            Total Base Cost (ML): <span className="font-semibold text-gray-800">{new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(totalBaseCost)}</span>
                        </span>
                         <span className="w-px h-5 bg-gray-300"></span>
                        <div className="flex items-center space-x-2">
                             <label htmlFor="projectDuration" className="text-sm font-medium text-gray-700 whitespace-nowrap">Project Duration:</label>
                             <input
                                type="number"
                                id="projectDuration"
                                value={project.projectDuration}
                                onChange={(e) => handleProjectUpdate('projectDuration', Number(e.target.value))}
                                min="1"
                                max="50"
                                className="w-16 px-2 py-1 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm"
                                title="Set the expected duration of the project in years for time-based driver calculations."
                             />
                             <span className="text-sm">Yrs</span>
                        </div>
                        <span className="w-px h-5 bg-gray-300"></span>
                         <div className="flex items-center space-x-2">
                             <label htmlFor="escalationRate" className="text-sm font-medium text-gray-700 whitespace-nowrap">Annual Escalation:</label>
                             <input
                                type="number"
                                id="escalationRate"
                                value={project.escalationRate || 0}
                                onChange={(e) => handleProjectUpdate('escalationRate', parseFloat(e.target.value))}
                                step="0.1"
                                className="w-16 px-2 py-1 bg-white text-gray-900 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary focus:border-primary sm:text-sm text-right"
                                title="The annual percentage rate used to calculate Year of Expenditure (YOE) costs."
                             />
                             <span className="text-sm">%</span>
                        </div>
                        </>
                    )}
                </div>
            </div>
            <div className="flex items-center space-x-4">
                 <button
                    onClick={handleExportConfig}
                    className="flex items-center px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary shadow-sm"
                    title="Export full project configuration to ZIP"
                >
                    <ArrowDownTrayIcon className="w-5 h-5 mr-2" />
                    Export Config
                </button>
                 {project.id && <DataImporter onImportRiskCSV={handleImportRiskCSV} onImportProjectZip={handleImportProjectZip} />}
                 <button
                    onClick={handleExportPdf}
                    disabled={!simulationResults || isExportingPdf}
                    className="inline-flex items-center px-4 py-2 bg-success text-white text-sm font-medium rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-success disabled:bg-gray-400 disabled:cursor-not-allowed shadow-sm"
                >
                    {isExportingPdf ? (
                        <>
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Exporting...
                        </>
                    ) : (
                        <>
                            <ArrowDownTrayIcon className="-ml-1 mr-2 h-5 w-5" />
                            Export Report (PDF)
                        </>
                    )}
                </button>
            </div>
        </header>
        {renderContent()}
      </main>
    </div>
  );
}
