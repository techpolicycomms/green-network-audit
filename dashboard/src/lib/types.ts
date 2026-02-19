export interface Device {
  ip: string;
  hostname: string;
  status: string;
  mac: string;
  vendor: string;
  device_type: string;
  estimated_power_w: number;
  estimated_idle_w: number;
  scanned_at: string;
}

export interface HueBulb {
  id: string;
  name: string;
  model: string;
  on: boolean;
  brightness_pct: number;
  estimated_power_w: number;
}

export interface HueData {
  bulbs: HueBulb[];
  total_power_w: number;
}

export interface PowerSummary {
  total_active_w: number;
  total_idle_w: number;
  yearly_kwh: number;
}

export interface ScanResult {
  id: string;
  request_id: string | null;
  agent_id: string;
  network_range: string;
  devices: Device[];
  hue_data: HueData | null;
  power_summary: PowerSummary;
  platform_info: string;
  scanned_at: string;
}

export interface ScanRequest {
  id: string;
  agent_id: string;
  status: "pending" | "running" | "done" | "failed";
  requested_at: string;
  completed_at: string | null;
}
