
export enum View {
  PROJECT_STRUCTURE = 'Project Structure',
  RISK_REGISTER = 'Risk Register',
  SYSTEMIC_DRIVERS = 'Systemic Drivers',
  SIMULATION = 'Simulation',
  REPORTING = 'Reporting Dashboard',
  DOCUMENTATION = 'Documentation',
}

// Replaced Enum with dynamic strings managed in Project
export const DEFAULT_RISK_CATEGORIES = [
  'Design',
  'Right of Way',
  'Construction',
  'Environmental',
  'Utility',
  'Railroad',
  'Schedule',
  'Project Management'
];

export enum RiskType {
  THREAT = 'Threat',
  OPPORTUNITY = 'Opportunity',
  NONE = 'None',
}

export enum DependencyType {
  INDEPENDENT = 'Independent',
  MUTUALLY_INCLUSIVE = 'Mutually Inclusive',
  MUTUALLY_EXCLUSIVE = 'Mutually Exclusive',
}

export enum DistributionShape {
  TRIANGULAR = 'Triangular',
  PERT = 'PERT',
  BETA_GENERAL = 'Beta-General',
  AUTO_SELECT = 'Auto-Select',
}

export enum MitigationStatus {
  PROPOSED = 'Proposed',
  ACTIVE = 'Active',
  MONITORED = 'Monitored',
  CLOSED = 'Closed',
}

export interface Project {
  id: string;
  name: string;
  description: string;
  projectDuration: number; // in years
  escalationRate: number; // Annual percentage (e.g., 3.5)
  riskCategories: string[]; // Editable list of categories
  segments: Segment[]; // Level 1: Mini Projects / Spatial
  phases: Phase[];     // Level 2: Activities / Time (Design, CN, etc.)
  risks: Risk[];
  drivers: Driver[];
}

// Level 1: The "Mini Project" or Spatial Division (e.g., "Main Span")
export interface Segment {
  id: string;
  name: string;
}

// Level 2: The Activity/Phase within a Segment (e.g., "Design" phase of "Main Span")
export interface Phase {
  id: string;
  segmentId: string; // Parent Segment
  name: string;      // Matches a value in Project.riskCategories
  startDate: string;
  endDate: string;
  baseCostLow: number;
  baseCostMostLikely: number;
  baseCostHigh: number;
  designCompletion: number; // Percentage (0-100)
  driverId?: string;
}

export interface AnnualMultiplier {
    year: number;
    low: number;
    mostLikely: number;
    high: number;
}

export interface Driver {
  id: string;
  name: string;
  description: string;
  isTimeBased: boolean;
  // For single multiplier
  multiplierLow: number;
  multiplierMostLikely: number;
  multiplierHigh: number;
  // For time-based
  annualMultipliers: AnnualMultiplier[];
}

export interface Risk {
  id: string;
  name: string;
  status: string; // Legacy string status, prefer mitigationStatus for logic
  category: string; // Dynamic String
  description: string;
  response: string;
  
  // Risk Accountability
  owner?: string;
  mitigationStatus?: MitigationStatus;
  
  // Scope Linkage
  segmentId?: string; // Link risk to a specific segment

  // Cost properties
  type: RiskType; // Cost Threat/Opportunity
  costLow: number;
  costMostLikely: number;
  costHigh: number;
  
  // Schedule properties
  scheduleType: RiskType; // Schedule Threat/Opportunity
  scheduleLow: number; // months
  scheduleMostLikely: number; // months
  scheduleHigh: number;

  probability: number; // 0 to 1
  active: boolean; // Is it included in the simulation?
  
  dependencyType: DependencyType;
  dependentRiskId?: string;
  
  driverId?: string; // Link probability to a systemic driver
}

export interface SimulationConfig {
  iterations: number;
  seed: number;
  distributionShape: DistributionShape;
  gamma?: number;
}

export interface RiskContribution {
    id: string;
    name: string;
    occurrenceCount: number;
    totalCostImpactCY: number; // Current Year
    totalCostImpactYOE: number; // Year of Expenditure
    totalScheduleImpact: number;
}

export interface MetricsSet {
    baseCost: number;
    p50Cost: number;
    p80Cost: number;
    meanCost: number;
    stdDevCost: number;
    costPercentiles: { percentile: number; value: number }[];
    costDistribution: { midpoint: number; range: string; count: number }[];
}

export interface SimulationResult {
  iterations: number;
  config: SimulationConfig;
  
  // Schedule is typically common, though cost impact varies by time
  schedulePercentiles: { percentile: number; value: number }[];
  p50Schedule: number;
  p80Schedule: number;

  // Data separated by view
  cy: MetricsSet; // Current Year
  yoe: MetricsSet; // Year of Expenditure
  
  tornadoData: { id: string, name: string; impactCY: number; impactYOE: number }[];
  riskContributions: RiskContribution[];
  
  rawData: {
    iteration: number;
    costContingencyCY: number;
    costContingencyYOE: number;
    scheduleContingency: number;
    occurredRiskIds: string[];
  }[];
  
  contingencyAttribution: {
      component: string;
      averageContributionCY: number;
      averageContributionYOE: number;
      description: string;
  }[];
  
  keyMetrics: {
    topCostDriverName: string;
    topCostDriverId: string;
    topScheduleDriverName: string;
    topScheduleDriverId: string;
  };
}
