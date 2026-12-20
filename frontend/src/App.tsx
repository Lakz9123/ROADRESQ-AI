import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import type { Incident, ModuleId } from './types';
import { AboutView } from './views/AboutView';
import { AmbulancesView } from './views/AmbulancesView';
import { AnalyticsView } from './views/AnalyticsView';
import { AssessmentView } from './views/AssessmentView';
import { DashboardView } from './views/DashboardView';
import { FirstResponderView } from './views/FirstResponderView';
import { HospitalsView } from './views/HospitalsView';
import { IncidentsView } from './views/IncidentsView';
import { MapView } from './views/MapView';
import { ReportAccidentView } from './views/ReportAccidentView';

export function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backendOnline, setBackendOnline] = useState(true);
  const [refreshToken, setRefreshToken] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedIncidentId, setSelectedIncidentId] = useState<number | null>(null);
  const [activeCount, setActiveCount] = useState(0);
  const [p1Count, setP1Count] = useState(0);

  const checkStatus = useCallback(async () => {
    try {
      await api.health();
      setBackendOnline(true);
      const ov = await api.getDashboardOverview();
      setActiveCount(ov.summary.kpis.active_incidents);
      setP1Count(ov.summary.kpis.p1_critical_active);
    } catch {
      setBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [refreshToken, checkStatus]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshToken((t) => t + 1);
    await checkStatus();
    setTimeout(() => setRefreshing(false), 300);
  };

  const handleOpenIncident = (incidentId: number) => {
    setSelectedIncidentId(incidentId);
    setActiveModule('incidents');
  };

  const handleIncidentCreated = (incident: Incident) => {
    setRefreshToken((t) => t + 1);
    setSelectedIncidentId(incident.id);
    setActiveModule('incidents');
  };

  const handleDataChanged = () => {
    setRefreshToken((t) => t + 1);
  };

  return (
    <div className="min-h-screen bg-surface text-slate-900">
      <Sidebar
        active={activeModule}
        onSelect={setActiveModule}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeIncidentCount={activeCount}
        p1Count={p1Count}
      />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <TopBar
          active={activeModule}
          backendOnline={backendOnline}
          onOpenMobile={() => setMobileMenuOpen(true)}
          onRefresh={handleRefresh}
          refreshing={refreshing}
          onQuickReport={() => setActiveModule('report')}
        />

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 sm:p-6">
          {activeModule === 'dashboard' && (
            <DashboardView
              refreshToken={refreshToken}
              onNavigate={setActiveModule}
              onOpenIncident={handleOpenIncident}
            />
          )}
          {activeModule === 'report' && (
            <ReportAccidentView onIncidentCreated={handleIncidentCreated} />
          )}
          {activeModule === 'incidents' && (
            <IncidentsView
              refreshToken={refreshToken}
              selectedIncidentId={selectedIncidentId}
              onSelectIncidentId={setSelectedIncidentId}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeModule === 'assessment' && (
            <AssessmentView refreshToken={refreshToken} onDataChanged={handleDataChanged} />
          )}
          {activeModule === 'ambulances' && (
            <AmbulancesView
              refreshToken={refreshToken}
              onDataChanged={handleDataChanged}
              onOpenIncident={handleOpenIncident}
            />
          )}
          {activeModule === 'hospitals' && (
            <HospitalsView refreshToken={refreshToken} onDataChanged={handleDataChanged} />
          )}
          {activeModule === 'map' && (
            <MapView refreshToken={refreshToken} onOpenIncident={handleOpenIncident} />
          )}
          {activeModule === 'first-responder' && (
            <FirstResponderView refreshToken={refreshToken} />
          )}
          {activeModule === 'analytics' && <AnalyticsView refreshToken={refreshToken} />}
          {activeModule === 'about' && <AboutView />}
        </main>
      </div>
    </div>
  );
}

export default App;
