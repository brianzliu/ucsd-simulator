import type { DistrictId, GeoCoord, WorldCoord } from './world';

export type BugReportCategory =
  | 'floating_building'
  | 'facade_mismatch'
  | 'wrong_height'
  | 'terrain_seam'
  | 'tree_placement'
  | 'portal_blocked'
  | 'road_alignment'
  | 'other';

export type BugReportSeverity = 'low' | 'medium' | 'high';

export type BugReportStatus = 'open' | 'in_progress' | 'fixed' | 'shipped';

export interface BugReportCameraPose {
  position: [number, number, number];
  yaw: number;
}

export interface BugReport {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: BugReportStatus;
  category: BugReportCategory;
  severity: BugReportSeverity;
  title: string;
  description: string;
  worldCoord: WorldCoord;
  geoCoord: GeoCoord;
  districtId: DistrictId | null;
  nearestBuildingId?: string;
  nearestBuildingName?: string;
  nearestTreeSpecies?: string;
  cameraPose?: BugReportCameraPose;
  screenshotUrl?: string;
  assignedAgent?: string;
  fixNotes?: string;
  shippedCommit?: string;
}

export interface BugReportDraft {
  category: BugReportCategory;
  severity: BugReportSeverity;
  title: string;
  description: string;
  worldCoord: WorldCoord;
  geoCoord: GeoCoord;
  districtId: DistrictId | null;
  nearestBuildingId?: string;
  nearestBuildingName?: string;
  nearestTreeSpecies?: string;
  cameraPose?: BugReportCameraPose;
  screenshotDataUrl?: string;
}
