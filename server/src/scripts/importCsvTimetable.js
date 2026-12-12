import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const csvPath = path.resolve(__dirname, '../../seed/raw_timetable.csv');
const outPath = path.resolve(__dirname, '../../seed/timetable.json');

const PERIOD_META = {
  1: { roman: 'I', start: '9:30', end: '10:20', col: 1 },
  2: { roman: 'II', start: '10:20', end: '11:10', col: 3 },
  3: { roman: 'III', start: '11:10', end: '12:00', col: 5 },
  4: { roman: 'IV', start: '12:00', end: '12:50', col: 7 },
  5: { roman: 'V', start: '2:20', end: '3:10', col: 10 },
  6: { roman: 'VI', start: '3:10', end: '4:00', col: 12 },
  7: { roman: 'VII', start: '4:00', end: '4:50', col: 14 },
};

// RFC-4180 CSV parser supporting quoted multiline cells
function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows;
}

function mapDepartment(branchLine) {
  const s = branchLine.toLowerCase();
  if (s.includes('civil engineering')) return 'CED';
  if (s.includes('computer sc')) return 'CSED';
  if (s.includes('chemical')) return 'ChED';
  if (s.includes('electrical engineering')) return 'EED';
  if (s.includes('electronics & comm')) return 'ECED';
  if (s.includes('ece(iot)')) return 'ECE(IOT)';
  if (s.includes('mechanical')) return 'MED';
  if (s.includes('information technology')) return 'IT';
  if (s.includes('bba')) return 'BBA';
  if (s.includes('b.pharm')) return 'B.Pharm';
  if (s.includes('mca')) return 'MCA';
  return null;
}

function extractSection(branchRow) {
  const joined = branchRow.join(' ');
  const m = joined.match(/SEC[-\s]*([A-D])\b/i) || joined.match(/Section\s+([A-D])\b/i);
  return m ? m[1].toUpperCase() : 'A';
}

function extractDefaultRoom(branchRow) {
  const joined = branchRow.join(' ');
  const m = joined.match(/\b(TL-\d+|L-\d+)\b/i);
  return m ? m[1].toUpperCase() : 'Classroom';
}

function normalizeDay(cell) {
  if (!cell) return null;
  const low = cell.toLowerCase().replace(/[^a-z]/g, '');
  if (low === 'monday') return 'Monday';
  if (low === 'tuesday') return 'Tuesday';
  if (low === 'wednesday') return 'Wednesday';
  if (low === 'thursday') return 'Thursday';
  if (low === 'friday') return 'Friday';
  if (low === 'saturday' || low === 'satuskray') return 'Saturday';
  return null;
}

function normalizeCode(rawCode) {
  if (!rawCode) return '';
  let code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  // Normalize BCS160 -> BCS-160, BHS152 -> BHS-152, etc. (except BPT201T style)
  if (/^[A-Z]{3}\d{3}[A-Z]?$/.test(code) && !code.startsWith('BPT')) {
    code = `${code.slice(0, 3)}-${code.slice(3)}`;
  }
  return code;
}

function parseLegend(blockRows, legendStartIdx) {
  const legend = new Map();
  for (let i = legendStartIdx; i < blockRows.length; i += 1) {
    const row = blockRows[i];
    const joined = row.join(' ').trim();
    if (!joined || joined.startsWith('O/C')) continue;

    // Look for subject code in col 0 or col 4 (EED places code in col 4!)
    let code = null;
    let name = '';
    let faculty = '';

    const c0 = normalizeCode(row[0]);
    const c4 = normalizeCode(row[4]);

    if (/^[A-Z]{3}-?\d{3}[A-Z]?/.test(c0)) {
      code = c0.split(/\s+/)[0];
      // Strip trailing SEC* from BPT212P  SEC*
      const rawSplit = row[0].trim().split(/\s+/)[0];
      code = normalizeCode(rawSplit);
      name = (row[1] || '').trim();
      faculty = row.slice(9).filter(Boolean).join(' / ').trim();
    } else if (/^[A-Z]{3}-?\d{3}[A-Z]?/.test(c4)) {
      code = c4;
      name = (row[0] || '').trim();
      faculty = row.slice(9).filter(Boolean).join(' / ').trim();
    }

    if (code && name && !legend.has(code)) {
      legend.set(code, { subject_name: name, faculty });
    }
  }
  return legend;
}

function makePeriodRange(startP, endP) {
  const s = PERIOD_META[startP];
  const e = PERIOD_META[endP];
  return {
    period_number: startP === endP ? s.roman : `${s.roman}-${e.roman}`,
    period_order: startP,
    time_slot: `${s.start}-${e.end}`,
  };
}

function parsePracticalCell(rawText, defaultRoom) {
  // Handle typo like P/1/TRC-02/BCS-160/Ram,Sudha
  let text = rawText.trim();
  const hasArrow = /^<[-]+/.test(text);
  text = text.replace(/^<[-]+\s*/, '').trim();

  // Fix missing slash like P/1BHS-152/SG or P1/BPT208P/DSP/SC
  text = text.replace(/^P\s*\/?\s*([1-4])\s*\/?\s*/i, 'P/$1/');
  const parts = text.split(/[\/\\]+/).map((p) => p.trim()).filter(Boolean);

  if (parts[0] !== 'P' || parts.length < 3) return null;
  const batch = `P${parts[1]}`;

  let codeIdx = 2;
  let extraRoom = null;
  if (/^(ITRC|TRC|CL|CH|D&W)/i.test(parts[2]) && parts[3] && /^[A-Z]{3}-?\d{3}/i.test(parts[3])) {
    extraRoom = parts[2].replace(/^TRC-/i, 'ITRC-');
    codeIdx = 3;
  }

  const subjectCode = normalizeCode(parts[codeIdx]);
  if (!/^[A-Z]{3}-?\d{3}[A-Z]?$/.test(subjectCode)) return null;

  const rest = parts.slice(codeIdx + 1);
  let room = extraRoom;
  const facultyParts = [];

  for (const r of rest) {
    if (!room && /^(ITRC|D&W|CL-\d+|CH-\d+|TL-\d+)/i.test(r)) {
      room = r;
    } else {
      facultyParts.push(r);
    }
  }

  return {
    batch,
    subject_code: subjectCode,
    faculty: facultyParts.join(' / ') || 'Lab Faculty',
    room: room || `${defaultRoom} / Lab`,
    hasArrow,
  };
}

function parseTutorialCell(rawText, defaultRoom) {
  // e.g. T1/BHS-152/TL-206/SPY, T/2/BSM-160/AG/TL-110, T1//BSM-160/AKS/TL-206
  const clean = rawText.trim().replace(/^T\s*\/?\s*([12])\s*\/+\s*/i, 'T$1/');
  const parts = clean.split('/').map((p) => p.trim()).filter(Boolean);
  const batchMatch = parts[0]?.match(/^T([12])$/i);
  if (!batchMatch || parts.length < 2) return null;

  const batch = `T${batchMatch[1]}`;
  const subjectCode = normalizeCode(parts[1]);
  if (!/^[A-Z]{3}-?\d{3}[A-Z]?$/.test(subjectCode)) return null;

  const rest = parts.slice(2);
  let room = null;
  const facultyParts = [];
  for (const r of rest) {
    if (!room && /^(TL-?\d+|L-\d+)/i.test(r)) {
      room = r.toUpperCase().replace(/^TL(\d+)/, 'TL-$1');
    } else {
      facultyParts.push(r);
    }
  }

  return {
    batch,
    subject_code: subjectCode,
    faculty: facultyParts.join(' / ') || 'Faculty',
    room: room || defaultRoom,
  };
}

function parseBlock(blockRows) {
  const sessionRow = blockRows.find((r) => r.join(' ').includes('Session'));
  if (!sessionRow || sessionRow.join(' ').includes('2021-2022')) return null;

  const branchRow = blockRows.find((r) => r.join(' ').includes('Branch:'));
  if (!branchRow) return null;

  const department = mapDepartment(branchRow.join(' '));
  if (!department) return null;

  const section = extractSection(branchRow);
  const defaultRoom = extractDefaultRoom(branchRow);

  const headerIdx = blockRows.findIndex((r) => (r[0] || '').toLowerCase().startsWith('day/period'));
  if (headerIdx === -1) return null;

  // Locate day rows
  const dayIndices = [];
  for (let i = headerIdx + 1; i < blockRows.length; i += 1) {
    const dName = normalizeDay(blockRows[i][0]);
    if (dName) {
      dayIndices.push({ idx: i, day: dName });
    }
  }
  if (dayIndices.length === 0) return null;

  const lastDayIdx = dayIndices[dayIndices.length - 1].idx;
  const legendStartIdx = Math.min(blockRows.length, lastDayIdx + 4);
  const legend = parseLegend(blockRows, legendStartIdx);

  const resolveSubjectName = (code) => {
    if (code === 'ECA-II') return 'Extra Curricular Activities (ECA-II)';
    if (legend.has(code)) return legend.get(code).subject_name;
    // Fallback matching without hyphen
    const noHyphen = code.replace('-', '');
    for (const [k, v] of legend.entries()) {
      if (k.replace('-', '') === noHyphen) return v.subject_name;
    }
    return code;
  };

  const entries = [];

  for (let d = 0; d < dayIndices.length; d += 1) {
    const startRow = dayIndices[d].idx;
    const endRow = d + 1 < dayIndices.length ? dayIndices[d + 1].idx : Math.min(startRow + 4, blockRows.length);
    const dayName = dayIndices[d].day;
    const dayRows = blockRows.slice(startRow, endRow);

    // Track lecture/tutorial/practical per row & period
    for (let rIdx = 0; rIdx < dayRows.length; rIdx += 1) {
      const row = dayRows[rIdx];
      const nextDetailRow = dayRows[2] || dayRows[dayRows.length - 1];

      for (let p = 1; p <= 7; p += 1) {
        const col = PERIOD_META[p].col;
        const c1 = (row[col] || '').trim();
        const c2 = (row[col + 1] || '').trim();

        // 1. Lecture: L, CODE
        if (c1 === 'L' && c2) {
          const code = normalizeCode(c2);
          const d1 = (nextDetailRow[col] || '').trim();
          const d2 = (nextDetailRow[col + 1] || '').trim();
          let fac = d1;
          let rm = d2;
          if (!d1 && d2 && !/^(TL-?\d+|L-\d+)/i.test(d2)) {
            // BBA puts faculty initials in col+1 and uses block's default room
            fac = d2;
            rm = defaultRoom;
          }
          fac = fac || legend.get(code)?.faculty || 'Faculty';
          rm = rm || defaultRoom;
          const period = makePeriodRange(p, p);
          entries.push({
            department,
            section,
            day: dayName,
            ...period,
            subject_code: code,
            subject_name: resolveSubjectName(code),
            type: 'Lecture',
            faculty: fac,
            room: rm.toUpperCase().replace(/^TL(\d+)/, 'TL-$1'),
            batch: 'All',
          });
          continue;
        }

        // 2. BBA Tutorial: T1, CODE (or T2, CODE)
        if (/^T[12]$/i.test(c1) && c2) {
          const code = normalizeCode(c2);
          const fac =
            (nextDetailRow[col] || nextDetailRow[col + 1] || '').trim() ||
            legend.get(code)?.faculty ||
            'Faculty';
          const period = makePeriodRange(p, p);
          entries.push({
            department,
            section,
            day: dayName,
            ...period,
            subject_code: code,
            subject_name: resolveSubjectName(code),
            type: 'Tutorial',
            faculty: fac,
            room: defaultRoom,
            batch: c1.toUpperCase(),
          });
          continue;
        }

        // 3. ECA-II (Period VII)
        if (p === 7 && (c1 === 'ECA-II' || c2 === 'ECA-II')) {
          const period = makePeriodRange(7, 7);
          entries.push({
            department,
            section,
            day: dayName,
            ...period,
            subject_code: 'ECA-II',
            subject_name: 'Extra Curricular Activities (ECA-II)',
            type: 'Practical',
            faculty: 'CSA',
            room: 'CSA',
            batch: 'All',
          });
          continue;
        }

        // 4. Slash Tutorial: T1/..., T/1/...
        const tutToken = /^T\s*\/?\s*[12]\s*\//i.test(c1) ? c1 : /^T\s*\/?\s*[12]\s*\//i.test(c2) ? c2 : null;
        if (tutToken) {
          const parsed = parseTutorialCell(tutToken, defaultRoom);
          if (parsed) {
            const period = makePeriodRange(p, p);
            entries.push({
              department,
              section,
              day: dayName,
              ...period,
              subject_code: parsed.subject_code,
              subject_name: resolveSubjectName(parsed.subject_code),
              type: 'Tutorial',
              faculty: parsed.faculty,
              room: parsed.room,
              batch: parsed.batch,
            });
          }
          continue;
        }

        // 5. Practical: P/1/..., <----P/2/..., P1/...
        const pracToken =
          /^(?:<[-]+\s*)?P\s*\/?\s*[1-4]/i.test(c1)
            ? c1
            : /^(?:<[-]+\s*)?P\s*\/?\s*[1-4]/i.test(c2)
              ? c2
              : null;

        if (pracToken) {
          const parsed = parsePracticalCell(pracToken, defaultRoom);
          if (parsed) {
            // Determine end period for multi-period lab
            const halfMax = p <= 4 ? 4 : 7;
            let endP = p;

            // Scan forward in the same half-day across ALL rows to see if another lecture/tutorial/same-batch lab blocks
            const maxSpan = p <= 4 && parsed.hasArrow ? 4 : p >= 5 && department === 'B.Pharm' ? 3 : 2;
            for (let np = p + 1; np <= halfMax && np - p + 1 <= maxSpan; np += 1) {
              const nCol = PERIOD_META[np].col;
              let blocked = false;
              for (const dr of dayRows) {
                const nc1 = (dr[nCol] || '').trim();
                const nc2 = (dr[nCol + 1] || '').trim();
                const combined = `${nc1} ${nc2}`.trim();
                if (!combined) continue;
                if (nc1 === 'L' || /^T/i.test(nc1) || nc2 === 'ECA-II' || nc1 === 'ECA-II') {
                  blocked = true;
                  break;
                }
                if (/^(?:<[-]+\s*)?P\s*\/?\s*[1-4]/i.test(nc1) || /^(?:<[-]+\s*)?P\s*\/?\s*[1-4]/i.test(nc2)) {
                  const other = parsePracticalCell(nc1 || nc2, defaultRoom);
                  if (other && other.batch === parsed.batch) {
                    blocked = true;
                    break;
                  }
                }
              }
              if (blocked) break;
              endP = np;
            }

            // Ensure practical spans at least 2 periods if possible
            if (endP === p && p < halfMax) {
              endP = p + 1;
            }

            const period = makePeriodRange(p, endP);
            entries.push({
              department,
              section,
              day: dayName,
              ...period,
              subject_code: parsed.subject_code,
              subject_name: resolveSubjectName(parsed.subject_code),
              type: 'Practical',
              faculty: parsed.faculty,
              room: parsed.room,
              batch: parsed.batch,
            });
          }
        }
      }
    }
  }

  return { key: `${department}-${section}`, department, section, entries };
}

function main() {
  const raw = fs.readFileSync(csvPath, 'utf-8');
  const rows = parseCSV(raw);

  // Split into blocks starting with "M.M.M. University of Technology"
  const blockStarts = [];
  for (let i = 0; i < rows.length; i += 1) {
    if ((rows[i][0] || '').includes('M.M.M. University of Technology')) {
      blockStarts.push(i);
    }
  }

  const seenBlocks = new Set();
  const allEntries = [];
  const summary = [];

  for (let b = 0; b < blockStarts.length; b += 1) {
    const start = blockStarts[b];
    const end = b + 1 < blockStarts.length ? blockStarts[b + 1] : rows.length;
    const result = parseBlock(rows.slice(start, end));
    if (!result) continue;

    if (seenBlocks.has(result.key)) continue;
    seenBlocks.add(result.key);

    // Deduplicate identical entries inside block (e.g. CSED Sec-B Saturday typo)
    const entryKeys = new Set();
    const deduped = [];
    for (const e of result.entries) {
      const k = `${e.department}|${e.section}|${e.day}|${e.period_number}|${e.subject_code}|${e.batch}`;
      if (!entryKeys.has(k)) {
        entryKeys.add(k);
        deduped.push(e);
      }
    }

    allEntries.push(...deduped);
    summary.push({ department: result.department, section: result.section, count: deduped.length });
  }

  const output = {
    meta: {
      institution: 'M.M.M. University of Technology, Gorakhpur',
      semester: 'B.Tech 1st Year, Even Sem 2026-27',
      generatedFrom: 'raw_timetable.csv',
      periods: {
        I: '9:30-10:20',
        II: '10:20-11:10',
        III: '11:10-12:00',
        IV: '12:00-12:50',
        Lunch: '12:50-2:20',
        V: '2:20-3:10',
        VI: '3:10-4:00',
        VII: '4:00-4:50',
      },
    },
    entries: allEntries,
  };

  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
  console.log('Parsed MMMUT Timetable Blocks:');
  for (const s of summary) {
    console.log(`  - ${s.department} Sec-${s.section}: ${s.count} entries`);
  }
  console.log(`Total entries written to timetable.json: ${allEntries.length}`);
}

main();
