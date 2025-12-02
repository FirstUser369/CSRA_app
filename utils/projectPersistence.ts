
import JSZip from 'jszip';
import { Project, Phase, Segment, Risk, Driver, AnnualMultiplier, RiskType, DependencyType, MitigationStatus, DEFAULT_RISK_CATEGORIES } from '../types';

// Helper to escape CSV values
const e = (val: any) => {
    if (val === undefined || val === null) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
};

// Helper to parse CSV line respecting quotes
const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' && (i === 0 || line[i-1] !== '\\')) {
             if (i < line.length - 1 && line[i+1] === '"') {
                 current += '"';
                 i++;
             } else {
                 inQuotes = !inQuotes;
             }
        } else if (char === ',' && !inQuotes) {
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current);
    return result;
};

const parseCsv = (csvContent: string): string[][] => {
    return csvContent
        .replace(/\r/g, '')
        .split('\n')
        .filter(line => line.trim() !== '')
        .map(parseCsvLine);
};

export const exportProjectToZip = async (project: Project) => {
    const zip = new JSZip();

    // 1. Project Metadata
    const projectHeader = 'id,name,description,projectDuration,riskCategories,escalationRate';
    // Join categories with a pipe delimiter inside the CSV field
    const categoriesStr = project.riskCategories.join('|');
    const projectRow = `${e(project.id)},${e(project.name)},${e(project.description)},${project.projectDuration},${e(categoriesStr)},${project.escalationRate || 0}`;
    zip.file('project.csv', `${projectHeader}\n${projectRow}`);

    // 2. Segments (Level 1)
    const segmentsHeader = 'id,name';
    const segmentsRows = project.segments.map(s => `${e(s.id)},${e(s.name)}`).join('\n');
    zip.file('segments.csv', `${segmentsHeader}\n${segmentsRows}`);
    
    // 3. Phases (Level 2)
    const phasesHeader = 'id,segmentId,name,startDate,endDate,baseCostLow,baseCostMostLikely,baseCostHigh,designCompletion,driverId';
    const phasesRows = project.phases.map(p => 
        `${e(p.id)},${e(p.segmentId)},${e(p.name)},${e(p.startDate)},${e(p.endDate)},${p.baseCostLow},${p.baseCostMostLikely},${p.baseCostHigh},${p.designCompletion},${e(p.driverId)}`
    ).join('\n');
    zip.file('phases.csv', `${phasesHeader}\n${phasesRows}`);

    // 4. Risks
    const risksHeader = 'id,name,status,owner,mitigationStatus,category,description,response,type,costLow,costMostLikely,costHigh,scheduleType,scheduleLow,scheduleMostLikely,scheduleHigh,probability,active,dependencyType,dependentRiskId,driverId,segmentId';
    const risksRows = project.risks.map(r =>
        `${e(r.id)},${e(r.name)},${e(r.status)},${e(r.owner)},${e(r.mitigationStatus)},${e(r.category)},${e(r.description)},${e(r.response)},${e(r.type)},${r.costLow},${r.costMostLikely},${r.costHigh},${e(r.scheduleType)},${r.scheduleLow},${r.scheduleMostLikely},${r.scheduleHigh},${r.probability},${r.active},${e(r.dependencyType)},${e(r.dependentRiskId)},${e(r.driverId)},${e(r.segmentId)}`
    ).join('\n');
    zip.file('risks.csv', `${risksHeader}\n${risksRows}`);

    // 5. Drivers
    const driversHeader = 'id,name,description,isTimeBased,multiplierLow,multiplierMostLikely,multiplierHigh';
    const driversRows = project.drivers.map(d =>
        `${e(d.id)},${e(d.name)},${e(d.description)},${d.isTimeBased},${d.multiplierLow},${d.multiplierMostLikely},${d.multiplierHigh}`
    ).join('\n');
    zip.file('drivers.csv', `${driversHeader}\n${driversRows}`);

    // 6. Annual Multipliers (Flattened)
    const multHeader = 'driverId,year,low,mostLikely,high';
    const multRows = project.drivers.flatMap(d => 
        d.annualMultipliers.map(am => `${e(d.id)},${am.year},${am.low},${am.mostLikely},${am.high}`)
    ).join('\n');
    zip.file('driver_multipliers.csv', `${multHeader}\n${multRows}`);

    // Generate Zip
    const content = await zip.generateAsync({ type: 'blob' });
    
    // Trigger Download
    const url = URL.createObjectURL(content);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CSRA_Config_${project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

export const importProjectFromZip = async (zipData: ArrayBuffer): Promise<Project> => {
    const zip = await JSZip.loadAsync(zipData);
    
    const readCsv = async (filename: string): Promise<string[][]> => {
        const file = zip.file(filename);
        if (!file) return [];
        const content = await file.async('string');
        const rows = parseCsv(content);
        return rows.slice(1); // Skip header
    };

    // 1. Project
    const projectRows = await readCsv('project.csv');
    if (projectRows.length === 0) throw new Error("Missing project.csv");
    const pRow = projectRows[0];
    
    // Parse categories (index 4)
    let riskCategories = [...DEFAULT_RISK_CATEGORIES];
    if (pRow[4]) {
        riskCategories = pRow[4].split('|').map(s => s.trim()).filter(s => s);
    }
    
    // Parse Escalation (index 5)
    const escalationRate = pRow[5] ? Number(pRow[5]) : 0;

    // 2. Drivers & Multipliers
    const driverRows = await readCsv('drivers.csv');
    const multRows = await readCsv('driver_multipliers.csv');
    
    const drivers: Driver[] = driverRows.map(row => ({
        id: row[0],
        name: row[1],
        description: row[2],
        isTimeBased: row[3] === 'true',
        multiplierLow: Number(row[4]),
        multiplierMostLikely: Number(row[5]),
        multiplierHigh: Number(row[6]),
        annualMultipliers: []
    }));

    multRows.forEach(row => {
        const driverId = row[0];
        const driver = drivers.find(d => d.id === driverId);
        if (driver) {
            driver.annualMultipliers.push({
                year: Number(row[1]),
                low: Number(row[2]),
                mostLikely: Number(row[3]),
                high: Number(row[4])
            });
        }
    });

    // 3. Segments (Level 1)
    const segmentRows = await readCsv('segments.csv');
    const segments: Segment[] = segmentRows.map(row => ({
        id: row[0],
        name: row[1],
    }));

    // 4. Phases (Level 2)
    const phaseRows = await readCsv('phases.csv');
    const phases: Phase[] = phaseRows.map(row => ({
        id: row[0],
        segmentId: row[1],
        name: row[2],
        startDate: row[3],
        endDate: row[4],
        baseCostLow: Number(row[5]),
        baseCostMostLikely: Number(row[6]),
        baseCostHigh: Number(row[7]),
        designCompletion: Number(row[8]),
        driverId: row[9] || undefined
    }));

    // 5. Risks
    const riskRows = await readCsv('risks.csv');
    const risks: Risk[] = riskRows.map(row => ({
        id: row[0],
        name: row[1],
        status: row[2],
        owner: row[3] || undefined,
        mitigationStatus: (row[4] as MitigationStatus) || MitigationStatus.PROPOSED,
        category: row[5],
        description: row[6],
        response: row[7],
        type: row[8] as RiskType,
        costLow: Number(row[9]),
        costMostLikely: Number(row[10]),
        costHigh: Number(row[11]),
        scheduleType: row[12] as RiskType,
        scheduleLow: Number(row[13]),
        scheduleMostLikely: Number(row[14]),
        scheduleHigh: Number(row[15]),
        probability: Number(row[16]),
        active: row[17] === 'true',
        dependencyType: row[18] as DependencyType,
        dependentRiskId: row[19] || undefined,
        driverId: row[20] || undefined,
        segmentId: row[21] || undefined,
    }));

    return {
        id: pRow[0],
        name: pRow[1],
        description: pRow[2],
        projectDuration: Number(pRow[3]),
        escalationRate,
        riskCategories,
        segments,
        phases,
        risks,
        drivers
    };
};
