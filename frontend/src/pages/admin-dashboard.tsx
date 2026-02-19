// frontend/src/pages/admin-dashboard.tsx
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/auth";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import {
  AlertTriangle, Trophy, Star, Users, FileText,
  Loader2, CheckCircle2, TrendingUp, Award, Bell,
  Clock, IndianRupee, Building2, Calendar, XCircle,
  ChevronRight, Inbox
} from "lucide-react";

// ─── Interfaces ───────────────────────────────────────────────────────────────

interface Stats {
  total_tenders: number;
  active_tenders: number;
  awarded_tenders: number;
  total_vendors: number;
  total_bids: number;
  categories: { name: string; value: number }[];
}

interface Tender {
  id: string;
  title: string;
  organization: string;
  status: string;
  category: string;
  budget: number | null;
  bid_count: number;
  deadline: string | null;
  created_at: string;
}

interface Bid {
  id: string;
  vendor_id: string;
  vendor_name: string;
  vendor_rating: number;
  amount: number;
  delivery_days: number;
  ai_score: number;
  is_anomaly: boolean;
  status: string;
  proposal: string;
  created_at: string;
  tender_title?: string;
  tender_organization?: string;
}

interface Vendor {
  user_id: string;
  company_name: string;
  specialty: string;
  rating: number;
  total_bids: number;
  won_bids: number;
  win_rate: number;
  is_verified: boolean;
}

interface Notification {
  id: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

function formatBudget(v: number | null) {
  if (!v) return "N/A";
  if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(1)} Cr`;
  if (v >= 100_000)    return `₹${(v / 100_000).toFixed(1)} L`;
  return `₹${v.toLocaleString()}`;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return "just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function ScoreBadge({ score, anomaly }: { score: number; anomaly: boolean }) {
  if (anomaly) return (
    <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 gap-1">
      <AlertTriangle className="w-3 h-3" /> Anomaly
    </Badge>
  );
  const color = score >= 70
    ? "bg-green-50 text-green-700 border-green-200"
    : score >= 40
      ? "bg-yellow-50 text-yellow-700 border-yellow-200"
      : "bg-red-50 text-red-700 border-red-200";
  const label = score >= 70 ? "Excellent" : score >= 40 ? "Good" : "Poor";
  return (
    <Badge variant="outline" className={color}>
      {score.toFixed(0)}/100 · {label}
    </Badge>
  );
}

const NOTIF_ICON: Record<string, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" />,
  alert:   <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />,
  info:    <Bell           className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />,
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [selectedTender, setSelectedTender] = useState<string | null>(null);
  const [activeTab, setActiveTab]           = useState("overview");
  const [notifOpen, setNotifOpen]           = useState(false);
  const [rateDialog, setRateDialog]         = useState<{ open: boolean; vendorId: string; tenderId: string }>({
    open: false, vendorId: "", tenderId: "",
  });
  const [rateForm, setRateForm] = useState({ score: "5", comment: "" });

  // ── Queries ────────────────────────────────────────────────────────────────

  const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
    queryKey: ["/api/admin/stats"],
    queryFn: () => apiFetch<Stats>("/admin/stats"),
    refetchInterval: 30_000,
  });

  const { data: tenders = [] } = useQuery<Tender[]>({
    queryKey: ["/api/tenders"],
    queryFn: () => apiFetch<Tender[]>("/tenders"),
    refetchInterval: 30_000,
  });

  const { data: tenderDetail, isLoading: bidsLoading } = useQuery<{ bids: Bid[] }>({
    queryKey: ["/api/tenders", selectedTender],
    queryFn: () => apiFetch<{ bids: Bid[] }>(`/tenders/${selectedTender}`),
    enabled: !!selectedTender,
    refetchInterval: 15_000,   // refresh bids every 15s so new bids appear automatically
  });

  const { data: vendors = [] } = useQuery<Vendor[]>({
    queryKey: ["/api/vendors"],
    queryFn: () => apiFetch<Vendor[]>("/vendors"),
  });

  const { data: notifications = [], refetch: refetchNotifs } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
    queryFn: () => apiFetch<Notification[]>("/notifications"),
    refetchInterval: 15_000,   // poll every 15 seconds
  });

  // ── Derived data ───────────────────────────────────────────────────────────

  const unread       = notifications.filter(n => !n.is_read).length;
  const activeTenders  = tenders.filter(t => t.status === "active");
  const awardedTenders = tenders.filter(t => t.status === "awarded");

  // All bids across all tenders for the "Active Bids" tab
  // We pull them from tenderDetail when a tender is selected, or show a summary
  const currentBids   = tenderDetail?.bids ?? [];
  const activeBids    = currentBids.filter(b => ["submitted", "under_review"].includes(b.status));
  const awardedBids   = currentBids.filter(b => b.status === "awarded");
  const rejectedBids  = currentBids.filter(b => b.status === "rejected");

  const topBid = currentBids
    .filter(b => !b.is_anomaly && b.status !== "rejected")
    .sort((a, b) => b.ai_score - a.ai_score)[0];

  // ── Mutations ──────────────────────────────────────────────────────────────

  const awardMutation = useMutation({
    mutationFn: (bidId: string) => apiFetch(`/bids/${bidId}/award`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/tenders"] });
      qc.invalidateQueries({ queryKey: ["/api/tenders", selectedTender] });
      qc.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      qc.invalidateQueries({ queryKey: ["/api/notifications"] });
      refetchNotifs();
      toast({ title: "Bid awarded! Vendor has been notified. 🎉" });
    },
    onError: (err: Error) => toast({ title: err.message, variant: "destructive" }),
  });

  const rateMutation = useMutation({
    mutationFn: (data: { vendor_id: string; tender_id: string; score: number; comment: string }) =>
      apiFetch("/ratings", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/vendors"] });
      toast({ title: "Rating submitted ⭐" });
      setRateDialog({ open: false, vendorId: "", tenderId: "" });
    },
    onError: (err: Error) => toast({ title: err.message, variant: "destructive" }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => apiFetch("/notifications/read-all", { method: "PATCH" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  // ── Bid card (reusable) ────────────────────────────────────────────────────

  function BidCard({ bid }: { bid: Bid }) {
    const isTop = bid.id === topBid?.id;
    return (
      <div className={`p-4 border rounded-xl space-y-3 transition-colors ${isTop ? "border-primary/60 bg-primary/5" : "hover:bg-muted/20"}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {isTop && <Trophy className="w-5 h-5 text-yellow-500 shrink-0" />}
            <div>
              <p className="font-semibold">{bid.vendor_name}</p>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mt-0.5">
                <span className="flex items-center gap-1">
                  <IndianRupee className="w-3 h-3" />{(bid.amount / 100_000).toFixed(2)} L
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />{bid.delivery_days} days
                </span>
                <span className="flex items-center gap-1">
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                  {bid.vendor_rating > 0 ? bid.vendor_rating.toFixed(1) : "New"}
                </span>
                <span className="text-xs">{timeAgo(bid.created_at)}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            <ScoreBadge score={bid.ai_score} anomaly={bid.is_anomaly} />
            {isTop && (
              <Badge className="bg-primary text-primary-foreground">AI Recommended</Badge>
            )}
          </div>
        </div>

        {bid.proposal && (
          <p className="text-sm text-muted-foreground line-clamp-2 bg-muted/40 rounded p-2">
            {bid.proposal}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRateDialog({
              open: true,
              vendorId: bid.vendor_id,
              tenderId: selectedTender ?? "",
            })}
          >
            <Star className="w-3 h-3 mr-1" /> Rate Vendor
          </Button>

          {(bid.status === "submitted" || bid.status === "under_review") ? (
            <Button
              size="sm"
              onClick={() => awardMutation.mutate(bid.id)}
              disabled={awardMutation.isPending}
            >
              {awardMutation.isPending
                ? <Loader2 className="w-3 h-3 animate-spin mr-1" />
                : <Trophy className="w-3 h-3 mr-1" />
              }
              Award Bid
            </Button>
          ) : (
            <Badge variant="outline" className={
              bid.status === "awarded"
                ? "bg-green-50 text-green-700 border-green-200"
                : "bg-red-50 text-red-700 border-red-200"
            }>
              {bid.status === "awarded"
                ? <><CheckCircle2 className="w-3 h-3 mr-1" />Awarded</>
                : <><XCircle className="w-3 h-3 mr-1" />Rejected</>
              }
            </Badge>
          )}
        </div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="container px-4 py-8 mx-auto md:px-8">

      {/* ── Page Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold font-heading">Admin Dashboard</h1>
          <p className="text-muted-foreground">Platform statistics, tender management, and vendor oversight.</p>
        </div>

        {/* Notification Bell */}
        <div className="relative">
          <Button
            variant="outline"
            size="icon"
            className="relative w-10 h-10"
            onClick={() => setNotifOpen(true)}
          >
            <Bell className="w-5 h-5" />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* ── Stat Cards ──────────────────────────────────────────────────────── */}
      {statsLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid gap-4 mb-8 md:grid-cols-5">
          {[
            { label: "Total Tenders",  value: stats?.total_tenders,   icon: <FileText    className="w-5 h-5 text-blue-500" />,   tab: "tenders" },
            { label: "Active Tenders", value: stats?.active_tenders,  icon: <TrendingUp  className="w-5 h-5 text-green-500" />,  tab: "active-bids" },
            { label: "Awarded",        value: stats?.awarded_tenders, icon: <Award       className="w-5 h-5 text-yellow-500" />, tab: "awarded-bids" },
            { label: "Vendors",        value: stats?.total_vendors,   icon: <Users       className="w-5 h-5 text-purple-500" />, tab: "vendors" },
            { label: "Total Bids",     value: stats?.total_bids,      icon: <CheckCircle2 className="w-5 h-5 text-orange-500" />, tab: "bids" },
          ].map((s, i) => (
            <Card
              key={i}
              className="cursor-pointer hover:border-primary/50 hover:shadow-sm transition-all"
              onClick={() => setActiveTab(s.tab)}
            >
              <CardContent className="flex items-center p-5 space-x-3">
                <div className="p-2 rounded-lg bg-muted">{s.icon}</div>
                <div>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <h3 className="text-xl font-bold">{s.value ?? "—"}</h3>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Charts ──────────────────────────────────────────────────────────── */}
      {stats && (
        <div className="grid gap-6 mb-8 md:grid-cols-2 lg:grid-cols-7">
          <Card className="col-span-4">
            <CardHeader><CardTitle>Tenders by Category</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={stats.categories}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card className="col-span-3">
            <CardHeader><CardTitle>Category Split</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={stats.categories} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value">
                    {stats.categories.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-3 mt-2">
                {stats.categories.map((c, i) => (
                  <div key={i} className="flex items-center gap-1 text-xs">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    {c.name}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Main Tabs ────────────────────────────────────────────────────────── */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4 flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tenders">Manage Tenders</TabsTrigger>
          <TabsTrigger value="active-bids" className="gap-1">
            Active Bids
            {activeTenders.length > 0 && (
              <Badge className="ml-1 h-4 px-1.5 text-[10px]">{activeTenders.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="awarded-bids" className="gap-1">
            Awarded Bids
            {awardedTenders.length > 0 && (
              <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">{awardedTenders.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="bids">Bid Evaluation</TabsTrigger>
          <TabsTrigger value="vendors">Vendors</TabsTrigger>
        </TabsList>

        {/* ── Overview Tab ──────────────────────────────────────────────────── */}
        <TabsContent value="overview">
          <div className="grid gap-6 md:grid-cols-2">
            {/* Recent activity */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="w-4 h-4" /> Recent Activity
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {notifications.slice(0, 6).map(n => (
                  <div key={n.id} className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${n.is_read ? "bg-background" : "bg-blue-50/50 border-blue-100"}`}>
                    {NOTIF_ICON[n.type] ?? NOTIF_ICON.info}
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${!n.is_read ? "font-medium" : "text-muted-foreground"}`}>{n.message}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{timeAgo(n.created_at)}</p>
                    </div>
                    {!n.is_read && (
                      <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                    )}
                  </div>
                ))}
                {notifications.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Inbox className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No activity yet</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick stats */}
            <Card>
              <CardHeader><CardTitle>Quick Overview</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-green-500" />
                      <span className="text-sm font-medium">Active Tenders</span>
                    </div>
                    <span className="text-xl font-bold text-green-500">{stats?.active_tenders ?? 0}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-medium">Awarded Tenders</span>
                    </div>
                    <span className="text-xl font-bold text-blue-500">{stats?.awarded_tenders ?? 0}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm font-medium">Total Bids Received</span>
                    </div>
                    <span className="text-xl font-bold text-yellow-500">{stats?.total_bids ?? 0}</span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-lg bg-purple-500/10 border border-purple-500/20">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-purple-500" />
                      <span className="text-sm font-medium">Registered Vendors</span>
                    </div>
                    <span className="text-xl font-bold text-purple-500">{stats?.total_vendors ?? 0}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Manage Tenders Tab ────────────────────────────────────────────── */}
        <TabsContent value="tenders">
          <Card>
            <CardHeader>
              <CardTitle>All Tenders</CardTitle>
              <CardDescription>Click a tender then switch to "Bid Evaluation" to review its bids.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {tenders.map(t => (
                  <div
                    key={t.id}
                    onClick={() => { setSelectedTender(t.id); setActiveTab("bids"); }}
                    className={`flex items-center justify-between p-4 border rounded-lg cursor-pointer transition-colors hover:bg-muted/40 ${selectedTender === t.id ? "border-primary bg-primary/5" : ""}`}
                  >
                    <div>
                      <p className="font-medium">{t.title}</p>
                      <p className="text-sm text-muted-foreground">{t.organization} · {t.category}</p>
                      {t.deadline && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <Calendar className="w-3 h-3" />
                          Deadline: {new Date(t.deadline).toLocaleDateString("en-IN")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">{formatBudget(t.budget)}</span>
                      <Badge variant="outline" className={
                        t.status === "active"  ? "bg-green-50 text-green-700 border-green-200" :
                        t.status === "awarded" ? "bg-blue-50 text-blue-700 border-blue-200" :
                        "bg-gray-100 text-gray-700"
                      }>{t.status}</Badge>
                      <Badge variant="secondary">{t.bid_count} bids</Badge>
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                ))}
                {tenders.length === 0 && (
                  <p className="text-center text-muted-foreground py-10">No tenders yet.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Active Bids Tab ───────────────────────────────────────────────── */}
        <TabsContent value="active-bids">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-500" />
                Active Tenders & Pending Bids
              </CardTitle>
              <CardDescription>
                All currently open tenders with bids awaiting your decision.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {activeTenders.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No active tenders right now.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {activeTenders.map(tender => (
                    <ActiveTenderCard
                      key={tender.id}
                      tender={tender}
                      onViewBids={() => { setSelectedTender(tender.id); setActiveTab("bids"); }}
                      onAward={awardMutation.mutate}
                      awarding={awardMutation.isPending}
                      onRate={(vendorId) => setRateDialog({ open: true, vendorId, tenderId: tender.id })}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Awarded Bids Tab ──────────────────────────────────────────────── */}
        <TabsContent value="awarded-bids">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5 text-yellow-500" />
                Awarded Tenders
              </CardTitle>
              <CardDescription>
                Completed tenders with their winning vendor details.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {awardedTenders.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Trophy className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No awarded tenders yet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {awardedTenders.map(tender => (
                    <AwardedTenderCard
                      key={tender.id}
                      tender={tender}
                      onViewDetails={() => { setSelectedTender(tender.id); setActiveTab("bids"); }}
                      onRate={(vendorId) => setRateDialog({ open: true, vendorId, tenderId: tender.id })}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Bid Evaluation Tab ────────────────────────────────────────────── */}
        <TabsContent value="bids">
          <Card>
            <CardHeader>
              <CardTitle>AI Bid Evaluation</CardTitle>
              <CardDescription>
                {selectedTender
                  ? "Bids ranked by AI score. Green = recommended winner."
                  : "Select a tender from Manage Tenders tab first."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!selectedTender && (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>Select a tender first</p>
                  <Button variant="outline" className="mt-4" onClick={() => setActiveTab("tenders")}>
                    Go to Tenders
                  </Button>
                </div>
              )}
              {selectedTender && bidsLoading && (
                <div className="flex justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              )}
              {selectedTender && tenderDetail && (
                <div className="space-y-4">
                  {/* Bid tabs: All / Active / Awarded / Rejected */}
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { label: `All (${currentBids.length})`,        bids: currentBids },
                      { label: `Pending (${activeBids.length})`,     bids: activeBids },
                      { label: `Awarded (${awardedBids.length})`,    bids: awardedBids },
                      { label: `Rejected (${rejectedBids.length})`,  bids: rejectedBids },
                    ].map(({ label, bids: subBids }) => (
                      <div key={label} className="text-xs font-medium text-muted-foreground border rounded-full px-3 py-1">
                        {label}
                      </div>
                    ))}
                  </div>

                  {currentBids.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No bids submitted yet.</p>
                  ) : (
                    [...currentBids]
                      .sort((a, b) => b.ai_score - a.ai_score)
                      .map(bid => <BidCard key={bid.id} bid={bid} />)
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Vendors Tab ───────────────────────────────────────────────────── */}
        <TabsContent value="vendors">
          <Card>
            <CardHeader><CardTitle>Registered Vendors</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-3">
                {vendors.map(v => (
                  <div key={v.user_id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/30">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{v.company_name}</p>
                        {v.is_verified && (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                            Verified
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{v.specialty}</p>
                    </div>
                    <div className="flex items-center gap-6 text-sm text-right">
                      <div>
                        <p className="font-medium flex items-center gap-1">
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          {v.rating > 0 ? v.rating.toFixed(1) : "No ratings"}
                        </p>
                        <p className="text-muted-foreground text-xs">Rating</p>
                      </div>
                      <div>
                        <p className="font-medium">{v.total_bids}</p>
                        <p className="text-muted-foreground text-xs">Bids</p>
                      </div>
                      <div>
                        <p className="font-medium text-green-600">{v.win_rate}%</p>
                        <p className="text-muted-foreground text-xs">Win Rate</p>
                      </div>
                    </div>
                  </div>
                ))}
                {vendors.length === 0 && (
                  <p className="text-muted-foreground text-center py-8">No vendors registered yet.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Notifications Dialog ──────────────────────────────────────────────── */}
      <Dialog open={notifOpen} onOpenChange={setNotifOpen}>
        <DialogContent className="max-w-md max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Bell className="w-5 h-5" /> Notifications
                {unread > 0 && (
                  <Badge className="bg-red-500 text-white">{unread} new</Badge>
                )}
              </span>
              {unread > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => markAllReadMutation.mutate()}
                >
                  Mark all read
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 space-y-2 pr-1">
            {notifications.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Inbox className="w-10 h-10 mx-auto mb-3 opacity-30" />
                <p>No notifications yet</p>
              </div>
            ) : (
              notifications.map(n => (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && markReadMutation.mutate(n.id)}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted/40 ${
                    n.is_read ? "bg-background opacity-70" : "bg-blue-50/60 border-blue-100"
                  }`}
                >
                  {NOTIF_ICON[n.type] ?? NOTIF_ICON.info}
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm ${!n.is_read ? "font-medium" : "text-muted-foreground"}`}>
                      {n.message}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.is_read && (
                    <div className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Rate Vendor Dialog ────────────────────────────────────────────────── */}
      <Dialog open={rateDialog.open} onOpenChange={open => setRateDialog(p => ({ ...p, open }))}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Rate Vendor</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <Label>Score (1 – 5)</Label>
              <Select value={rateForm.score} onValueChange={v => setRateForm(p => ({ ...p, score: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["1", "2", "3", "4", "5"].map(s => (
                    <SelectItem key={s} value={s}>{"⭐".repeat(+s)} ({s}/5)</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Comment (optional)</Label>
              <Input
                placeholder="Great delivery, professional…"
                value={rateForm.comment}
                onChange={e => setRateForm(p => ({ ...p, comment: e.target.value }))}
              />
            </div>
            <Button
              className="w-full"
              onClick={() => rateMutation.mutate({
                vendor_id: rateDialog.vendorId,
                tender_id: rateDialog.tenderId,
                score: parseFloat(rateForm.score),
                comment: rateForm.comment,
              })}
              disabled={rateMutation.isPending}
            >
              {rateMutation.isPending ? "Submitting…" : "Submit Rating"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sub-components (kept outside main component to avoid re-renders) ─────────

function ActiveTenderCard({
  tender, onViewBids, onAward, awarding, onRate,
}: {
  tender: Tender;
  onViewBids: () => void;
  onAward: (bidId: string) => void;
  awarding: boolean;
  onRate: (vendorId: string) => void;
}) {
  const { data: detail } = useQuery<{ bids: { id: string; vendor_id: string; vendor_name: string; amount: number; delivery_days: number; ai_score: number; is_anomaly: boolean; status: string; created_at: string }[] }>({
    queryKey: ["/api/tenders", tender.id],
    queryFn: () => apiFetch(`/tenders/${tender.id}`),
    refetchInterval: 15_000,
  });

  const pendingBids = detail?.bids.filter(b => ["submitted", "under_review"].includes(b.status)) ?? [];
  const topBid = [...(detail?.bids ?? [])]
    .filter(b => !b.is_anomaly && b.status !== "rejected")
    .sort((a, b) => b.ai_score - a.ai_score)[0];

  return (
    <div className="border rounded-xl overflow-hidden">
      {/* Tender header */}
      <div className="flex items-center justify-between p-4 bg-muted/30 border-b">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{tender.title}</h3>
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
              Active
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground flex items-center gap-3 mt-0.5">
            <span className="flex items-center gap-1"><Building2 className="w-3 h-3" />{tender.organization}</span>
            <span>{formatBudget(tender.budget)}</span>
            {tender.deadline && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {new Date(tender.deadline).toLocaleDateString("en-IN")}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{pendingBids.length} pending bid{pendingBids.length !== 1 ? "s" : ""}</Badge>
          <Button size="sm" variant="outline" onClick={onViewBids}>
            View All <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </div>
      </div>

      {/* Bid list */}
      {pendingBids.length === 0 ? (
        <div className="p-6 text-center text-muted-foreground text-sm">
          No pending bids yet.
        </div>
      ) : (
        <div className="divide-y">
          {pendingBids.slice(0, 3).map(bid => (
            <div key={bid.id} className={`flex items-center justify-between p-4 ${bid.id === topBid?.id ? "bg-primary/5" : "hover:bg-muted/20"}`}>
              <div className="flex items-center gap-3">
                {bid.id === topBid?.id && <Trophy className="w-4 h-4 text-yellow-500 shrink-0" />}
                <div>
                  <p className="font-medium text-sm">{bid.vendor_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatBudget(bid.amount)} · {bid.delivery_days} days · {timeAgo(bid.created_at)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  bid.ai_score >= 70 ? "bg-green-100 text-green-700"
                  : bid.ai_score >= 40 ? "bg-yellow-100 text-yellow-700"
                  : "bg-red-100 text-red-700"
                }`}>
                  AI: {bid.ai_score.toFixed(0)}
                </span>
                <Button
                  size="sm"
                  variant={bid.id === topBid?.id ? "default" : "outline"}
                  onClick={() => onAward(bid.id)}
                  disabled={awarding}
                >
                  <Trophy className="w-3 h-3 mr-1" /> Award
                </Button>
              </div>
            </div>
          ))}
          {pendingBids.length > 3 && (
            <div className="p-3 text-center">
              <Button variant="ghost" size="sm" onClick={onViewBids}>
                +{pendingBids.length - 3} more bids → View All
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AwardedTenderCard({
  tender, onViewDetails, onRate,
}: {
  tender: Tender;
  onViewDetails: () => void;
  onRate: (vendorId: string) => void;
}) {
  const { data: detail } = useQuery<{ bids: { id: string; vendor_id: string; vendor_name: string; amount: number; delivery_days: number; ai_score: number; status: string; created_at: string }[] }>({
    queryKey: ["/api/tenders", tender.id],
    queryFn: () => apiFetch(`/tenders/${tender.id}`),
  });

  const winner = detail?.bids.find(b => b.status === "awarded");

  return (
    <div className="border rounded-xl overflow-hidden border-green-200/60">
      <div className="flex items-center justify-between p-4 bg-green-50/50 border-b border-green-100">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-yellow-500" />
            <h3 className="font-semibold">{tender.title}</h3>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-xs">
              Awarded
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{tender.organization} · {formatBudget(tender.budget)}</p>
        </div>
        <Button size="sm" variant="outline" onClick={onViewDetails}>
          Details <ChevronRight className="w-3 h-3 ml-1" />
        </Button>
      </div>

      {winner ? (
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-yellow-100 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-yellow-600" />
            </div>
            <div>
              <p className="font-semibold text-sm">{winner.vendor_name}</p>
              <p className="text-xs text-muted-foreground">
                Won with {formatBudget(winner.amount)} · {winner.delivery_days} days · AI Score: {winner.ai_score.toFixed(0)}/100
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onRate(winner.vendor_id)}
          >
            <Star className="w-3 h-3 mr-1" /> Rate Vendor
          </Button>
        </div>
      ) : (
        <div className="p-4 text-sm text-muted-foreground">Loading winner details…</div>
      )}
    </div>
  );
}