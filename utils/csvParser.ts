
import { Risk, Phase, Segment, RiskType, DependencyType, DEFAULT_RISK_CATEGORIES } from '../types';

const toRiskType = (value: string | undefined): RiskType => {
    if (!value || value.trim() === '') return RiskType.NONE;
    const lowerValue = value.toLowerCase();
    if (lowerValue.includes('oppo')) return RiskType.OPPORTUNITY;
    if (lowerValue.includes('threat')) return RiskType.THREAT;
    return RiskType.NONE;
};

const toDependencyType = (value: string | undefined): DependencyType => {
    if (!value) return DependencyType.INDEPENDENT;
    const lowerValue = value.toLowerCase();
    if (lowerValue.includes('inclusive')) return DependencyType.MUTUALLY_INCLUSIVE;
    if (lowerValue.includes('exclusive')) return DependencyType.MUTUALLY_EXCLUSIVE;
    return DependencyType.INDEPENDENT;
};


const safeParseFloat = (value: string | undefined): number => {
    if (!value) return 0;
    const cleanedValue = value.replace(/[$,]/g, '').trim();
    if (cleanedValue === '' || cleanedValue === '-') return 0;
    return parseFloat(cleanedValue) || 0;
};

const splitCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' && (i === 0 || line[i-1] !== '\\')) {
            inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current);
    return result.map(v => v.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
};

const HEADER_MAPPINGS: { [key: string]: string[] } = {
    id: ['riskreg#', 'risk id', 'id'],
    name: ['risk event name', 'risk name', 'event'],
    status: ['risk status', 'status'],
    category: ['risk category', 'category', 'phase'],
    segment: ['segment', 'affected segment', 'linked segment', 'scope'],
    description: ['detailed description of risk event', 'description'],
    response: ['risk response', 'response', 'mitigation'],
    costType: ['cost risk threat / opportunity', 'cost type'],
    scheduleType: ['schedule threat/ opportunity', 'schedule type'],
    probability: ['probability including dependency', 'probability', 'prob', 'likelihood'],
    costLow: ['low cost, ($)', 'low cost', 'cost low'],
    costML: ['most likely cost, ($)', 'most likely cost', 'cost ml'],
    costHigh: ['high cost, ($)', 'high cost', 'cost high'],
    scheduleLow: ['low schedule, (mos)', 'low schedule', 'schedule low'],
    scheduleML: ['most likely schedule, (mos)', 'most likely schedule', 'schedule ml'],
    scheduleHigh: ['high schedule, (mos)', 'high schedule', 'schedule high'],
    active: ['yesno', 'active', 'include'],
    dependencyType: ['dependency', 'dependency type'],
    dependentRiskName: ['dependent risk event name', 'dependent risk'],
};


export const parseRiskRegisterCSV = (csvData: string, existingCategories: string[] = DEFAULT_RISK_CATEGORIES): { risks: Risk[], segments: Segment[], phases: Phase[] } => {
    const lines = csvData.replace(/\r/g, '').split('\n').filter(line => line.trim() !== '');
    
    // 1. Find Header Row
    let headerIndex = -1;
    let maxScore = 0;
    const allHeaderVariants = Object.values(HEADER_MAPPINGS).flat();
    
    lines.forEach((line, index) => {
        const columns = line.toLowerCase().split(',');
        let score = 0;
        columns.forEach(col => {
            if (allHeaderVariants.includes(col.trim().replace(/"/g, ''))) {
                score++;
            }
        });
        if (score > maxScore && score > 3) {
            maxScore = score;
            headerIndex = index;
        }
    });

    if (headerIndex === -1) {
        throw new Error("Could not find a valid header row in the CSV.");
    }

    // 2. Map Headers
    const headers = splitCsvLine(lines[headerIndex]).map(h => h.toLowerCase().trim());
    const columnIndexMap = new Map<string, number>();
    
    for (const [canonicalName, variants] of Object.entries(HEADER_MAPPINGS)) {
        for (const variant of variants) {
            const index = headers.indexOf(variant);
            if (index !== -1) {
                columnIndexMap.set(canonicalName, index);
                break;
            }
        }
    }
    
    // 3. Parse Data Rows
    const dataLines = lines.slice(headerIndex + 1);
    const segmentsMap = new Map<string, Segment>();
    const phasesMap = new Map<string, Phase>(); // Key: segmentId_category
    const riskNameMap = new Map<string, string>();

    const get = (values: string[], key: string): string | undefined => {
        const index = columnIndexMap.get(key);
        return index !== undefined ? values[index] : undefined;
    };

    const tempRisks = dataLines.map((line, index) => {
        const values = splitCsvLine(line);
        
        // Handle Segment (Level 1)
        const segmentName = get(values, 'segment') || 'General Project Scope';
        let segment = segmentsMap.get(segmentName);
        if (!segment) {
            segment = {
                id: `seg_${segmentsMap.size + 1}_${segmentName.replace(/\W/g, '')}`,
                name: segmentName
            };
            segmentsMap.set(segmentName, segment);
        }

        // Handle Category/Phase (Level 2)
        const categoryStr = get(values, 'category') || 'Construction';
        
        // Ensure this category maps to a Phase in the Segment
        const phaseKey = `${segment.id}_${categoryStr}`;
        if (!phasesMap.has(phaseKey)) {
            phasesMap.set(phaseKey, {
                id: `phase_${phasesMap.size + 1}_${categoryStr.replace(/\W/g, '')}`,
                segmentId: segment.id,
                name: categoryStr,
                startDate: new Date().toISOString().split('T')[0],
                endDate: new Date().toISOString().split('T')[0],
                baseCostLow: 0, baseCostMostLikely: 0, baseCostHigh: 0,
                designCompletion: 100,
            });
        }

        const riskId = get(values, 'id') || `risk_${index + 1}`;
        const riskName = get(values, 'name') || 'Unnamed Risk';

        if(riskName && riskName.toLowerCase().trim() !== '') {
            riskNameMap.set(riskName.toLowerCase(), riskId);
        }
        
        const activeValue = get(values, 'active');
        const isActive = activeValue === '1' || activeValue?.toLowerCase() === 'yes' || activeValue === undefined;

        return {
            id: riskId,
            name: riskName,
            status: get(values, 'status') || 'Active',
            category: categoryStr,
            description: get(values, 'description') || '',
            response: get(values, 'response') || '',
            type: toRiskType(get(values, 'costType')),
            scheduleType: toRiskType(get(values, 'scheduleType')),
            probability: safeParseFloat(get(values, 'probability')),
            costLow: safeParseFloat(get(values, 'costLow')),
            costMostLikely: safeParseFloat(get(values, 'costML')),
            costHigh: safeParseFloat(get(values, 'costHigh')),
            scheduleLow: safeParseFloat(get(values, 'scheduleLow')),
            scheduleMostLikely: safeParseFloat(get(values, 'scheduleML')),
            scheduleHigh: safeParseFloat(get(values, 'scheduleHigh')),
            active: isActive,
            dependencyType: toDependencyType(get(values, 'dependencyType')),
            dependentRiskName: get(values, 'dependentRiskName'),
            segmentId: segment.id,
        };
    }).filter(r => r.id && r.name && r.id.trim() !== '' && r.name.trim() !== '');

    const risks: Risk[] = tempRisks.map(tempRisk => {
        const { dependentRiskName, ...rest } = tempRisk;
        let dependentRiskId: string | undefined = undefined;

        if (dependentRiskName) {
            dependentRiskId = riskNameMap.get(dependentRiskName.toLowerCase().trim());
        }
        
        return { ...rest, dependentRiskId };
    });

    return {
        risks,
        segments: Array.from(segmentsMap.values()),
        phases: Array.from(phasesMap.values()),
    };
};
