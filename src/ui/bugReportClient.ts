import type { BugReport, BugReportDraft, BugReportStatus } from '../types/bugs';

const STORAGE_KEY = 'ucsd_sim_bug_reports_v1';

function readLocalReports(): BugReport[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BugReport[]) : [];
  } catch {
    return [];
  }
}

function writeLocalReports(reports: BugReport[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports.slice(0, 200)));
  } catch {
    // Ignore storage quota issues
  }
}

export class BugReportClient {
  private reports: BugReport[] = [];
  private listeners: Array<(reports: readonly BugReport[]) => void> = [];
  private backendAvailable = true;

  subscribe(fn: (reports: readonly BugReport[]) => void): () => void {
    this.listeners.push(fn);
    fn(this.reports);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.reports);
  }

  getReports(): readonly BugReport[] {
    return this.reports;
  }

  async refresh(): Promise<readonly BugReport[]> {
    try {
      const res = await fetch('/api/bug-reports', { signal: AbortSignal.timeout(3000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { reports?: BugReport[] };
      this.backendAvailable = true;
      const serverReports = Array.isArray(json.reports) ? json.reports : [];
      const localReports = readLocalReports().filter(
        (lr) => !serverReports.some((sr) => sr.id === lr.id)
      );
      this.reports = [...serverReports, ...localReports];
      this.emit();
      return this.reports;
    } catch {
      this.backendAvailable = false;
      this.reports = readLocalReports();
      this.emit();
      return this.reports;
    }
  }

  async submit(draft: BugReportDraft): Promise<BugReport> {
    try {
      const res = await fetch('/api/bug-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { report: BugReport };
      this.backendAvailable = true;
      this.reports = [json.report, ...this.reports.filter((r) => r.id !== json.report.id)];
      this.emit();
      return json.report;
    } catch {
      this.backendAvailable = false;
      const existing = readLocalReports();
      const nextNum =
        existing.reduce((max, r) => {
          const m = /^LOCAL-(\d+)$/.exec(r.id);
          return m ? Math.max(max, Number(m[1])) : max;
        }, 0) + 1;
      const now = new Date().toISOString();
      const report: BugReport = {
        id: `LOCAL-${String(nextNum).padStart(4, '0')}`,
        createdAt: now,
        updatedAt: now,
        status: 'open',
        category: draft.category,
        severity: draft.severity,
        title: draft.title,
        description: draft.description,
        worldCoord: draft.worldCoord,
        geoCoord: draft.geoCoord,
        districtId: draft.districtId,
        nearestBuildingId: draft.nearestBuildingId,
        nearestBuildingName: draft.nearestBuildingName,
        nearestTreeSpecies: draft.nearestTreeSpecies,
        cameraPose: draft.cameraPose,
      };
      const updated = [report, ...existing];
      writeLocalReports(updated);
      this.reports = updated;
      this.emit();
      return report;
    }
  }

  async updateStatus(id: string, status: BugReportStatus, fixNotes?: string): Promise<void> {
    if (this.backendAvailable && !id.startsWith('LOCAL-')) {
      try {
        const res = await fetch(`/api/bug-reports/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, fixNotes }),
        });
        if (res.ok) {
          const json = (await res.json()) as { report: BugReport };
          this.reports = this.reports.map((r) => (r.id === id ? json.report : r));
          this.emit();
          return;
        }
      } catch {
        // Fallback below
      }
    }
    this.reports = this.reports.map((r) =>
      r.id === id ? { ...r, status, fixNotes: fixNotes ?? r.fixNotes, updatedAt: new Date().toISOString() } : r
    );
    writeLocalReports(this.reports.filter((r) => r.id.startsWith('LOCAL-')));
    this.emit();
  }
}
