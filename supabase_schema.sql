-- Run this in the Supabase SQL Editor (https://supabase.com/dashboard > SQL Editor)

CREATE TABLE IF NOT EXISTS scan_requests (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'failed')),
  requested_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS scan_results (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id UUID REFERENCES scan_requests(id),
  agent_id TEXT NOT NULL,
  network_range TEXT,
  devices JSONB DEFAULT '[]',
  hue_data JSONB,
  power_summary JSONB,
  platform_info TEXT,
  scanned_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_scan_requests_agent ON scan_requests(agent_id, status);
CREATE INDEX idx_scan_results_agent ON scan_results(agent_id);
CREATE INDEX idx_scan_results_time ON scan_results(scanned_at DESC);

ALTER TABLE scan_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE scan_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on scan_requests"
  ON scan_requests FOR SELECT USING (true);
CREATE POLICY "Allow public insert on scan_requests"
  ON scan_requests FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on scan_requests"
  ON scan_requests FOR UPDATE USING (true);

CREATE POLICY "Allow public read on scan_results"
  ON scan_results FOR SELECT USING (true);
CREATE POLICY "Allow public insert on scan_results"
  ON scan_results FOR INSERT WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE scan_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE scan_results;
