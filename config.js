// Supabase project settings. Both values are safe to publish: the anon key
// only allows what the row level security in supabase/schema.sql allows.
// Find them in Supabase: Project Settings -> API.
window.SUJ_CONFIG = {
  supabaseUrl: 'https://mjxdymgsxeyrmgmkcwiu.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1qeGR5bWdzeGV5cm1nbWtjd2l1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwMjY1ODIsImV4cCI6MjEwODYwMjU4Mn0.8rQsHJLFkFM2E0CbviJCdGBFgsCZ2RuX9czikBQgei4',
  // Turn on after Google is set up in Supabase (Authentication -> Sign In / Providers -> Google).
  googleSignIn: false,
};
