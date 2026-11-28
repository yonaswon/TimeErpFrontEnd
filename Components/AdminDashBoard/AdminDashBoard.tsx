'use client';
import React, { useState, useEffect } from 'react';
import api from '../../api';
import './AdminDashBoard.css';
import AdminSidebar from './AdminSidebar';
import FilterBar from './FilterBar';
import { Menu } from 'lucide-react';
import DashboardOverview from './DashboardOverview';
import OrderTimeline from './OrderTimeline';
import SalesLeadsStats from './SalesLeadsStats';
import ProductionStats from './ProductionStats';
import FinanceStats from './FinanceStats';
import StockOverview from './StockOverview';
import OrderDetailOverlay from './OrderDetailOverlay';
import MaterialDetailOverlay from './MaterialDetailOverlay';
import PurchaseDetailOverlay from './PurchaseDetailOverlay';
import ContainerDetailOverlay from './ContainerDetailOverlay';
import AiChat from './Ai/AiChat';
import StockRecord from '../StockRecord/StockRecord';
import MaterialUsageProgress from './MaterialUsageProgress';
import CallLogList from './CallLogs/CallLogList';
import CallRecordingsList from './CallRecordings/CallRecordingsList';
import CrmManager from './CRM/CrmManager';
import FollowUpsPanel from './CRM/FollowUpsPanel';
import CrmAdminDashboard from './CRM/CrmAdminDashboard';
import CrmSetup from './CRM/CrmSetup';
import AttendanceDashboard from './Attendance/AttendanceDashboard';
import { DashboardData, Filters } from './types';

const CRM_ADMIN_DASHBOARD_V2 = process.env.NEXT_PUBLIC_CRM_ADMIN_DASHBOARD_V2 !== '0';

export default function AdminDashBoard() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [activeSection, setActiveSection] = useState('overview');
    const [data, setData] = useState<DashboardData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [filters, setFilters] = useState<Filters>({
        date_from: '', date_to: '', posted_by: '',
        order_difficulty: '', order_status: '', design_type: ''
    });
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [selectedMaterial, setSelectedMaterial] = useState<number | null>(null);
    const [selectedPurchase, setSelectedPurchase] = useState<number | null>(null);
    const [selectedContainer, setSelectedContainer] = useState<number | null>(null);

    const handleSectionChange = (section: string) => {
        if (section === 'hr') {
            window.location.href = '/hr';
            return;
        }
        setActiveSection(section);
    };

    const fetchDashboardData = async (currentFilters: Filters) => {
        try {
            setLoading(true);
            setError('');
            const params: Record<string, string> = {};
            Object.entries(currentFilters).forEach(([key, value]) => {
                if (value) params[key] = value;
            });
            const response = await api.get('/api/admin-dashboard/', { params });
            setData(response.data);
        } catch (err: any) {
            setError(err?.response?.data?.error || 'Failed to load dashboard data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData(filters);
    }, []);

    const handleApplyFilters = (newFilters: Filters) => {
        setFilters(newFilters);
        fetchDashboardData(newFilters);
    };

    const handleResetFilters = () => {
        const emptyFilters: Filters = {
            date_from: '', date_to: '', posted_by: '',
            order_difficulty: '', order_status: '', design_type: ''
        };
        setFilters(emptyFilters);
        fetchDashboardData(emptyFilters);
    };

    const sectionTitles: Record<string, string> = {
        overview: 'Dashboard Overview',
        orders: 'Orders',
        sales: 'Sales & Leads',
        production: 'Production',
        finance: 'Finance',
        stock: 'Stock Management',
        'stock-records': 'Stock Records',
        'material-usage': 'Material Usage Progress',
        'call-logs': 'Call Logs Dashboard',
        'call-recordings': 'Call Recordings & Transcripts',
        crm: 'CRM Overview',
        'crm-leads': 'CRM · Leads',
        'crm-conversations': 'CRM · Conversations',
        'crm-followups': 'CRM · Follow-ups',
        'crm-setup': 'CRM · Setup',
        attendance: 'Attendance Dashboard',
        ai: 'AI Assistant',
    };

    const renderContent = () => {
        // Self-contained sections that don't need dashboard data
        if (activeSection === 'stock-records') return <StockRecord />;
        if (activeSection === 'material-usage') return <MaterialUsageProgress />;
        if (activeSection === 'call-logs') return <CallLogList />;
        if (activeSection === 'call-recordings') return <CallRecordingsList />;
        if (activeSection === 'crm') return CRM_ADMIN_DASHBOARD_V2 ? <CrmAdminDashboard /> : <CrmManager />;
        if (activeSection === 'crm-leads') return <CrmManager initialMode="leads" />;
        if (activeSection === 'crm-conversations') return <CrmManager initialMode="conversations" />;
        if (activeSection === 'crm-followups') return <FollowUpsPanel />;
        if (activeSection === 'crm-setup') return <CrmSetup />;
        if (activeSection === 'attendance') return <AttendanceDashboard />;
        if (activeSection === 'ai') return <AiChat onBack={() => setActiveSection('overview')} />;

        if (loading) {
            return (
                <div className="admin-loading">
                    <div className="admin-spinner" />
                    Loading dashboard data...
                </div>
            );
        }
        if (error) {
            return (
                <div className="admin-loading" style={{ color: 'var(--admin-danger)' }}>
                    {error}
                </div>
            );
        }
        if (!data) return null;

        switch (activeSection) {
            case 'overview':
                return <DashboardOverview data={data} />;
            case 'orders':
                return <OrderTimeline data={data} onSelectOrder={setSelectedOrder} onSelectContainer={setSelectedContainer} />;
            case 'sales':
                return <SalesLeadsStats data={data} />;
            case 'production':
                return <ProductionStats data={data} />;
            case 'finance':
                return <FinanceStats data={data} onPurchaseClick={setSelectedPurchase} onSelectContainer={setSelectedContainer} onSelectOrder={setSelectedOrder} />;
            case 'stock':
                return <StockOverview data={data} onMaterialClick={setSelectedMaterial} />;
            case 'stock-records':
                return <StockRecord />;
            case 'ai':
                return <AiChat onBack={() => setActiveSection('overview')} />;
            default:
                return <DashboardOverview data={data} />;
        }
    };

    return (
        <div className={`admin-dashboard ${activeSection === 'ai' ? 'ai-active' : ''}`}>
            {activeSection !== 'ai' && (
                <AdminSidebar
                    activeSection={activeSection}
                    onSectionChange={handleSectionChange}
                    isOpen={isSidebarOpen}
                    setIsOpen={setIsSidebarOpen}
                />
            )}
            <main className={`admin-content ${!isSidebarOpen && activeSection !== 'ai' ? 'sidebar-collapsed' : ''} ${activeSection === 'ai' ? 'ai-full-screen' : ''}`}>
                {activeSection !== 'ai' && (
                    <div className="admin-content-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <button className="admin-hamburger-btn" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                                <Menu size={24} />
                            </button>
                            <h1>{sectionTitles[activeSection]}</h1>
                        </div>
                    </div>
                )}
                {activeSection !== 'ai' && activeSection !== 'orders' && activeSection !== 'finance' && activeSection !== 'attendance' && activeSection !== 'call-recordings' && activeSection !== 'call-logs' && activeSection !== 'crm' && activeSection !== 'crm-leads' && activeSection !== 'crm-conversations' && activeSection !== 'crm-followups' && activeSection !== 'crm-setup' && (
                    <FilterBar
                        filters={filters}
                        onApply={handleApplyFilters}
                        onReset={handleResetFilters}
                        designTypes={data?.design_types || []}
                    />
                )}
                {renderContent()}
            </main>
            <OrderDetailOverlay
                order={selectedOrder}
                onClose={() => setSelectedOrder(null)}
                onSelectContainer={(id: number) => {
                    setSelectedOrder(null);
                    setTimeout(() => setSelectedContainer(id), 100);
                }}
            />
            <MaterialDetailOverlay
                materialId={selectedMaterial}
                onClose={() => setSelectedMaterial(null)}
            />
            <PurchaseDetailOverlay
                purchaseId={selectedPurchase}
                onClose={() => setSelectedPurchase(null)}
            />
            <ContainerDetailOverlay
                containerId={selectedContainer}
                onClose={() => setSelectedContainer(null)}
                onSelectOrder={(order: any) => {
                    setSelectedContainer(null);
                    setSelectedOrder(order);
                }}
            />
        </div>
    );
}
