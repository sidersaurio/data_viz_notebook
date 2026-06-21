import { Router } from "express";
import * as XLSX from "xlsx";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, "../data/rendimento_metalico.xlsx");

interface RawRow {
  Corrida_ID: string;
  Tipo_Aco: string;
  Turno: string;
  Estado_Forno: string;
  Sucata_SGUS_pct: number | null;
  Sucata_SSHR_pct: number | null;
  Sucata_SPES_pct: number | null;
  Sucata_SREC_pct: number | null;
  Sucata_STES_pct: number | null;
  Sucata_SMIU_pct: number | null;
  Sucata_SMIST_pct: number | null;
  FeO_Escoria_pct: number | null;
  CaO_Escoria_pct: number | null;
  SiO2_Escoria_pct: number | null;
  MgO_Escoria_pct: number | null;
  MnO_Escoria_pct: number | null;
  Al2O3_Escoria_pct: number | null;
  Basicidade_B2: number | null;
  Energia_kWh_t: number | null;
  O2_Especifico_Nm3_t: number | null;
  GasNatural_Nm3_t: number | null;
  Cal_kg_t: number | null;
  Dolomita_kg_t: number | null;
  C_Injetado_kg_t: number | null;
  PowerOn_min: number | null;
  PowerOff_min: number | null;
  TapToTap_min: number | null;
  Pot_Media_MW: number | null;
  Temp_Vazamento_C: number | null;
  Fator_Potencia: number | null;
  THD_pct: number | null;
  Rendimento_pct: number | null;
}

let cachedData: RawRow[] | null = null;

function loadData(): RawRow[] {
  if (cachedData) return cachedData;
  const wb = XLSX.readFile(DATA_PATH);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<RawRow>(ws, { defval: null });
  cachedData = raw;
  return raw;
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function avg(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr: number[]): number {
  if (arr.length < 2) return 0;
  const mean = avg(arr);
  const variance = arr.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function pearson(xs: number[], ys: number[]): number {
  if (xs.length < 2) return 0;
  const mx = avg(xs);
  const my = avg(ys);
  const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
  const dx = Math.sqrt(xs.reduce((s, x) => s + Math.pow(x - mx, 2), 0));
  const dy = Math.sqrt(ys.reduce((s, y) => s + Math.pow(y - my, 2), 0));
  if (dx === 0 || dy === 0) return 0;
  return num / (dx * dy);
}

function toRecord(row: RawRow) {
  return {
    corrida_id: row.Corrida_ID,
    tipo_aco: (row.Tipo_Aco || "").trim(),
    turno: (row.Turno || "").trim(),
    estado_forno: (row.Estado_Forno || "").trim(),
    sucata_sgus_pct: num(row.Sucata_SGUS_pct),
    sucata_sshr_pct: num(row.Sucata_SSHR_pct),
    sucata_spes_pct: num(row.Sucata_SPES_pct),
    sucata_srec_pct: num(row.Sucata_SREC_pct),
    sucata_stes_pct: num(row.Sucata_STES_pct),
    sucata_smiu_pct: num(row.Sucata_SMIU_pct),
    sucata_smist_pct: num(row.Sucata_SMIST_pct),
    feo_escoria_pct: num(row.FeO_Escoria_pct),
    cao_escoria_pct: num(row.CaO_Escoria_pct),
    sio2_escoria_pct: num(row.SiO2_Escoria_pct),
    mgo_escoria_pct: num(row.MgO_Escoria_pct),
    mno_escoria_pct: num(row.MnO_Escoria_pct),
    al2o3_escoria_pct: num(row.Al2O3_Escoria_pct),
    basicidade_b2: num(row.Basicidade_B2),
    energia_kwh_t: num(row.Energia_kWh_t),
    o2_especifico_nm3_t: num(row.O2_Especifico_Nm3_t),
    gas_natural_nm3_t: num(row.GasNatural_Nm3_t),
    cal_kg_t: num(row.Cal_kg_t),
    dolomita_kg_t: num(row.Dolomita_kg_t),
    c_injetado_kg_t: num(row.C_Injetado_kg_t),
    power_on_min: num(row.PowerOn_min),
    power_off_min: num(row.PowerOff_min),
    tap_to_tap_min: num(row.TapToTap_min),
    pot_media_mw: num(row.Pot_Media_MW),
    temp_vazamento_c: num(row.Temp_Vazamento_C),
    fator_potencia: num(row.Fator_Potencia),
    thd_pct: num(row.THD_pct),
    rendimento_pct: num(row.Rendimento_pct),
  };
}

const NUMERIC_COLUMNS: Array<{ key: keyof RawRow; label: string }> = [
  { key: "Sucata_SGUS_pct", label: "Sucata SGUS (%)" },
  { key: "Sucata_SSHR_pct", label: "Sucata SSHR (%)" },
  { key: "Sucata_SPES_pct", label: "Sucata SPES (%)" },
  { key: "Sucata_SREC_pct", label: "Sucata SREC (%)" },
  { key: "Sucata_STES_pct", label: "Sucata STES (%)" },
  { key: "Sucata_SMIU_pct", label: "Sucata SMIU (%)" },
  { key: "Sucata_SMIST_pct", label: "Sucata SMIST (%)" },
  { key: "FeO_Escoria_pct", label: "FeO Escória (%)" },
  { key: "CaO_Escoria_pct", label: "CaO Escória (%)" },
  { key: "SiO2_Escoria_pct", label: "SiO2 Escória (%)" },
  { key: "MgO_Escoria_pct", label: "MgO Escória (%)" },
  { key: "MnO_Escoria_pct", label: "MnO Escória (%)" },
  { key: "Al2O3_Escoria_pct", label: "Al2O3 Escória (%)" },
  { key: "Basicidade_B2", label: "Basicidade B2" },
  { key: "Energia_kWh_t", label: "Energia (kWh/t)" },
  { key: "O2_Especifico_Nm3_t", label: "O2 Específico (Nm³/t)" },
  { key: "GasNatural_Nm3_t", label: "Gás Natural (Nm³/t)" },
  { key: "Cal_kg_t", label: "Cal (kg/t)" },
  { key: "Dolomita_kg_t", label: "Dolomita (kg/t)" },
  { key: "C_Injetado_kg_t", label: "C Injetado (kg/t)" },
  { key: "PowerOn_min", label: "Power On (min)" },
  { key: "PowerOff_min", label: "Power Off (min)" },
  { key: "TapToTap_min", label: "Tap-to-Tap (min)" },
  { key: "Pot_Media_MW", label: "Potência Média (MW)" },
  { key: "Temp_Vazamento_C", label: "Temp. Vazamento (°C)" },
  { key: "Fator_Potencia", label: "Fator de Potência" },
  { key: "THD_pct", label: "THD (%)" },
  { key: "Rendimento_pct", label: "Rendimento (%)" },
];

export const edaRouter = Router();

edaRouter.get("/overview", (_req, res) => {
  const data = loadData();
  const yields = data.map(r => num(r.Rendimento_pct)).filter((v): v is number => v !== null);
  const energies = data.map(r => num(r.Energia_kWh_t)).filter((v): v is number => v !== null);
  const tapToTaps = data.map(r => num(r.TapToTap_min)).filter((v): v is number => v !== null);
  const temps = data.map(r => num(r.Temp_Vazamento_C)).filter((v): v is number => v !== null);

  const steelTypes = [...new Set(data.map(r => (r.Tipo_Aco || "").trim()).filter(Boolean))].sort();
  const shifts = [...new Set(data.map(r => (r.Turno || "").trim()).filter(Boolean))].sort();
  const furnaceStates = [...new Set(data.map(r => (r.Estado_Forno || "").trim()).filter(Boolean))].sort();

  res.json({
    totalRecords: data.length,
    avgYield: +avg(yields).toFixed(3),
    minYield: +(Math.min(...yields)).toFixed(3),
    maxYield: +(Math.max(...yields)).toFixed(3),
    stdYield: +std(yields).toFixed(3),
    steelTypes,
    shifts,
    furnaceStates,
    avgEnergy: +avg(energies).toFixed(1),
    avgTapToTap: +avg(tapToTaps).toFixed(1),
    avgTemp: +avg(temps).toFixed(1),
  });
});

edaRouter.get("/records", (req, res) => {
  const data = loadData();
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10));
  const pageSize = Math.min(200, Math.max(1, parseInt(String(req.query.pageSize || "50"), 10)));
  const steelType = req.query.steelType as string | undefined;
  const shift = req.query.shift as string | undefined;
  const furnaceState = req.query.furnaceState as string | undefined;
  const minYield = req.query.minYield !== undefined ? parseFloat(String(req.query.minYield)) : undefined;
  const maxYield = req.query.maxYield !== undefined ? parseFloat(String(req.query.maxYield)) : undefined;
  const search = req.query.search as string | undefined;

  let filtered = data;

  if (steelType) {
    filtered = filtered.filter(r => (r.Tipo_Aco || "").trim() === steelType);
  }
  if (shift) {
    filtered = filtered.filter(r => (r.Turno || "").trim() === shift);
  }
  if (furnaceState) {
    filtered = filtered.filter(r => (r.Estado_Forno || "").trim() === furnaceState);
  }
  if (minYield !== undefined && !isNaN(minYield)) {
    filtered = filtered.filter(r => {
      const v = num(r.Rendimento_pct);
      return v !== null && v >= minYield;
    });
  }
  if (maxYield !== undefined && !isNaN(maxYield)) {
    filtered = filtered.filter(r => {
      const v = num(r.Rendimento_pct);
      return v !== null && v <= maxYield;
    });
  }
  if (search) {
    const s = search.toLowerCase();
    filtered = filtered.filter(r =>
      r.Corrida_ID?.toLowerCase().includes(s) ||
      (r.Tipo_Aco || "").toLowerCase().includes(s)
    );
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / pageSize);
  const start = (page - 1) * pageSize;
  const slice = filtered.slice(start, start + pageSize).map(toRecord);

  res.json({ data: slice, total, page, pageSize, totalPages });
});

edaRouter.get("/by-steel-type", (_req, res) => {
  const data = loadData();
  const groups: Record<string, number[]> = {};
  for (const row of data) {
    const key = (row.Tipo_Aco || "").trim() || "Desconhecido";
    const v = num(row.Rendimento_pct);
    if (v !== null) {
      if (!groups[key]) groups[key] = [];
      groups[key].push(v);
    }
  }
  const result = Object.entries(groups).map(([group, vals]) => ({
    group,
    count: vals.length,
    avgYield: +avg(vals).toFixed(3),
    minYield: +(Math.min(...vals)).toFixed(3),
    maxYield: +(Math.max(...vals)).toFixed(3),
    stdYield: +std(vals).toFixed(3),
  })).sort((a, b) => b.count - a.count);
  res.json(result);
});

edaRouter.get("/by-shift", (_req, res) => {
  const data = loadData();
  const groups: Record<string, number[]> = {};
  for (const row of data) {
    const key = (row.Turno || "").trim() || "Desconhecido";
    const v = num(row.Rendimento_pct);
    if (v !== null) {
      if (!groups[key]) groups[key] = [];
      groups[key].push(v);
    }
  }
  const result = Object.entries(groups).map(([group, vals]) => ({
    group,
    count: vals.length,
    avgYield: +avg(vals).toFixed(3),
    minYield: +(Math.min(...vals)).toFixed(3),
    maxYield: +(Math.max(...vals)).toFixed(3),
    stdYield: +std(vals).toFixed(3),
  })).sort((a, b) => b.avgYield - a.avgYield);
  res.json(result);
});

edaRouter.get("/by-furnace-state", (_req, res) => {
  const data = loadData();
  const groups: Record<string, number[]> = {};
  for (const row of data) {
    const key = (row.Estado_Forno || "").trim() || "Desconhecido";
    const v = num(row.Rendimento_pct);
    if (v !== null) {
      if (!groups[key]) groups[key] = [];
      groups[key].push(v);
    }
  }
  const result = Object.entries(groups).map(([group, vals]) => ({
    group,
    count: vals.length,
    avgYield: +avg(vals).toFixed(3),
    minYield: +(Math.min(...vals)).toFixed(3),
    maxYield: +(Math.max(...vals)).toFixed(3),
    stdYield: +std(vals).toFixed(3),
  })).sort((a, b) => b.avgYield - a.avgYield);
  res.json(result);
});

edaRouter.get("/correlations", (_req, res) => {
  const data = loadData();
  const yields = data.map(r => num(r.Rendimento_pct));

  const result = NUMERIC_COLUMNS
    .filter(c => c.key !== "Rendimento_pct")
    .map(({ key, label }) => {
      const pairs: Array<[number, number]> = [];
      for (let i = 0; i < data.length; i++) {
        const x = num(data[i][key] as number | null);
        const y = yields[i];
        if (x !== null && y !== null) pairs.push([x, y]);
      }
      const xs = pairs.map(p => p[0]);
      const ys = pairs.map(p => p[1]);
      return {
        variable: key,
        label,
        correlation: +pearson(xs, ys).toFixed(4),
      };
    })
    .sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));

  res.json(result);
});

edaRouter.get("/distribution", (req, res) => {
  const column = req.query.column as string;
  const bins = Math.min(50, Math.max(5, parseInt(String(req.query.bins || "20"), 10)));

  const colDef = NUMERIC_COLUMNS.find(c => c.key === column);
  if (!colDef) {
    res.status(400).json({ error: `Unknown column: ${column}` });
    return;
  }

  const data = loadData();
  const values = data.map(r => num(r[colDef.key] as number | null)).filter((v): v is number => v !== null);

  if (values.length === 0) {
    res.json([]);
    return;
  }

  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const binWidth = (maxV - minV) / bins;

  const counts = new Array(bins).fill(0);
  for (const v of values) {
    const idx = Math.min(bins - 1, Math.floor((v - minV) / binWidth));
    counts[idx]++;
  }

  const result = counts.map((count, i) => {
    const binStart = +(minV + i * binWidth).toFixed(3);
    const binEnd = +(minV + (i + 1) * binWidth).toFixed(3);
    return {
      binStart,
      binEnd,
      count,
      label: `${binStart}–${binEnd}`,
    };
  });

  res.json(result);
});

edaRouter.get("/energy-yield-trend", (_req, res) => {
  const data = loadData();
  const points = data
    .map(r => ({
      corrida_id: r.Corrida_ID,
      x: num(r.Energia_kWh_t),
      y: num(r.Rendimento_pct),
      tipo_aco: (r.Tipo_Aco || "").trim(),
    }))
    .filter(p => p.x !== null && p.y !== null) as Array<{
      corrida_id: string;
      x: number;
      y: number;
      tipo_aco: string;
    }>;

  // Sample up to 400 evenly distributed points
  const step = Math.max(1, Math.floor(points.length / 400));
  const sampled = points.filter((_, i) => i % step === 0);

  res.json(sampled);
});

edaRouter.get("/columns", (_req, res) => {
  res.json(
    NUMERIC_COLUMNS.map(c => ({
      key: c.key,
      label: c.label,
      isNumeric: true,
    }))
  );
});
