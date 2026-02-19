// frontend/src/pages/vendor-dashboard.tsx
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, getUser } from "@/lib/auth";
import {
  Award, Briefcase, FileText, Star, Clock, AlertCircle,
  Plus, Upload, Loader2, CheckCircle2, XCircle, IndianRupee
} from "lucide-react";

interface VendorProfile {
  company_name: string;
  rating: number;
  total_bids: number;
  won_bids: number;
  win_rate: number;
  is_verified: boolean;
  specialty: string;
}

interface Tender {
  id: string;
  title: string;
  organization: string;
  budget: number | null;
  deadline: string | null;
  status: string;
  category: string;
}

interface MyBid {
  id: string;
  amount: number;
  delivery_days: number;
  status: string;
  ai_score: number;
  is_anomaly: boolean;
  created_at: string;
  tender_title: string;
  tender_organization: string;
  tender_status: string;
}

const STATUS_BADGE: Record<string, string> = {
  submitted:     "bg-blue-50 text-blue-700 border-blue-200",
  under_review:  "bg-yellow-50 text-yellow-700 border-yellow-200",
  awarded:       "bg-green-50 text-green-700 border-green-200",
  rejected:      "bg-red-50 text-red-700 border-red-200",
};

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(s => (
        <Star key={s} className={`w-4 h-4 ${s <= Math.round(rating) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />
      ))}
      <span className="ml-1 text-sm font-medium">{rating > 0 ? rating.toFixed(1) : "New"}</span>
    </div>
  );
}

export default function VendorDashboard() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const user = getUser();
  const [bidOpen, setBidOpen] = useState(false);
  const [bidForm, setBidForm] = useState({
    tender_id: "", amount: "", delivery_days: "", proposal: "", document: null as File | null,
  });

  // Profile
  const { data: profile } = useQuery<VendorProfile>({
    queryKey: ["/api/vendors/me"],
    queryFn: () => apiFetch<VendorProfile>("/vendors/me"),
  });

  // My bids
  const { data: myBids = [], isLoading: bidsLoading } = useQuery<MyBid[]>({
    queryKey: ["/api/bids/my"],
    queryFn: () => apiFetch<MyBid[]>("/bids/my"),
  });

  // Active tenders (to pick from in bid form)
  const { data: tenders = [] } = useQuery<Tender[]>({
    queryKey: ["/api/tenders", "active"],
    queryFn: () => apiFetch<Tender[]>("/tenders?status=active"),
  });

  // Submit bid mutation
  const bidMutation = useMutation({
    mutationFn: async (data: typeof bidForm) => {
      const fd = new FormData();
      fd.append("amount", data.amount);
      fd.append("delivery_days", data.delivery_days);
      fd.append("proposal", data.proposal);
      if (data.document) fd.append("document", data.document);
      return apiFetch(`/tenders/${data.tender_id}/bids`, { method: "POST", body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/bids/my"] });
      qc.invalidateQueries({ queryKey: ["/api/vendors/me"] });
      toast({ title: "Bid submitted successfully! ✅" });
      setBidOpen(false);
      setBidForm({ tender_id: "", amount: "", delivery_days: "", proposal: "", document: null });
    },
    onError: (err: Error) => toast({ title: err.message, variant: "destructive" }),
  });

  const activeBids  = myBids.filter(b => ["submitted", "under_review"].includes(b.status));
  const historyBids = myBids.filter(b => ["awarded", "rejected"].includes(b.status));
  const wonBids     = myBids.filter(b => b.status === "awarded").length;

  const formatBudget = (v: number | null) => {
    if (!v) return "N/A";
    if (v >= 10_000_000) return `₹${(v / 10_000_000).toFixed(1)} Cr`;
    if (v >= 100_000)    return `₹${(v / 100_000).toFixed(1)} L`;
    return `₹${v.toLocaleString()}`;
  };

  return (
    <div className="container px-4 py-8 mx-auto md:px-8">
      {/* Header */}
      <div className="flex flex-col mb-8 space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0">
        <div>
          <h1 className="text-3xl font-bold font-heading">
            {profile?.company_name || user?.username || "Vendor Portal"}
          </h1>
          <p className="text-muted-foreground">{profile?.specialty || "Manage your bids and performance"}</p>
        </div>
        <div className="flex items-center gap-3">
          {profile?.is_verified && (
            <Badge variant="outline" className="px-3 py-1 text-sm bg-green-50 text-green-700 border-green-200">
              <div className="w-2 h-2 mr-2 bg-green-500 rounded-full animate-pulse" />
              Verified Vendor
            </Badge>
          )}
          {/* Submit Bid Dialog */}
          <Dialog open={bidOpen} onOpenChange={setBidOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2"><Plus className="w-4 h-4" /> Submit New Bid</Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Submit a Bid</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <Label>Select Tender *</Label>
                  <Select value={bidForm.tender_id} onValueChange={v => setBidForm(p => ({ ...p, tender_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Choose tender…" /></SelectTrigger>
                    <SelectContent>
                      {tenders.map(t => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.title} — {t.organization}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Bid Amount (₹) *</Label>
                    <Input type="number" placeholder="5000000" value={bidForm.amount} onChange={e => setBidForm(p => ({ ...p, amount: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label>Delivery (days) *</Label>
                    <Input type="number" placeholder="90" value={bidForm.delivery_days} onChange={e => setBidForm(p => ({ ...p, delivery_days: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Proposal / Cover Letter</Label>
                  <Textarea rows={4} placeholder="Describe your approach, experience, and why you're the best choice…" value={bidForm.proposal} onChange={e => setBidForm(p => ({ ...p, proposal: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label>Supporting Document (PDF/DOC, max 5MB)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={e => setBidForm(p => ({ ...p, document: e.target.files?.[0] || null }))}
                    />
                    <Upload className="w-4 h-4 text-muted-foreground shrink-0" />
                  </div>
                </div>
                <Button
                  className="w-full"
                  onClick={() => bidMutation.mutate(bidForm)}
                  disabled={bidMutation.isPending || !bidForm.tender_id || !bidForm.amount || !bidForm.delivery_days}
                >
                  {bidMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Submitting…</> : "Submit Bid"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-6 mb-8 md:grid-cols-4">
        {[
          { label: "Active Bids",    value: activeBids.length,  icon: <FileText  className="w-5 h-5 text-blue-500" /> },
          { label: "Bids Won",       value: wonBids,            icon: <Award     className="w-5 h-5 text-yellow-500" /> },
          { label: "Vendor Rating",  value: profile ? `${profile.rating > 0 ? profile.rating.toFixed(1) : "New"}/5` : "—", icon: <Star className="w-5 h-5 text-orange-500" /> },
          { label: "Win Rate",       value: profile ? `${profile.win_rate}%` : "—",  icon: <AlertCircle className="w-5 h-5 text-green-500" /> },
        ].map((stat, i) => (
          <Card key={i}>
            <CardContent className="flex items-center p-6 space-x-4">
              <div className="p-2 rounded-lg bg-muted">{stat.icon}</div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <h3 className="text-2xl font-bold font-heading">{stat.value}</h3>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="active-bids" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="active-bids">Active Bids ({activeBids.length})</TabsTrigger>
          <TabsTrigger value="history">Bid History ({historyBids.length})</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>

        {/* Active Bids Tab */}
        <TabsContent value="active-bids" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Current Active Bids</CardTitle>
              <CardDescription>Track your submitted proposals in real-time.</CardDescription>
            </CardHeader>
            <CardContent>
              {bidsLoading ? (
                <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : activeBids.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Briefcase className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>No active bids yet. Submit your first bid!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activeBids.map(bid => (
                    <div key={bid.id} className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 border rounded-lg bg-card hover:bg-muted/30 transition-colors gap-4">
                      <div className="flex items-start space-x-4">
                        <div className="p-2 rounded bg-primary/10 text-primary">
                          <Briefcase className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="font-semibold">{bid.tender_title}</h4>
                          <p className="text-sm text-muted-foreground">{bid.tender_organization}</p>
                          <div className="flex items-center mt-2 space-x-4 text-xs text-muted-foreground">
                            <span className="flex items-center"><Clock className="w-3 h-3 mr-1" /> {new Date(bid.created_at).toLocaleDateString("en-IN")}</span>
                            <span className="flex items-center"><IndianRupee className="w-3 h-3 mr-1" />{(bid.amount / 100_000).toFixed(1)} L</span>
                            <span>{bid.delivery_days} days</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {bid.ai_score > 0 && (
                          <div className="text-center">
                            <p className="text-xs text-muted-foreground">AI Score</p>
                            <p className={`font-bold text-sm ${bid.ai_score >= 70 ? "text-green-600" : bid.ai_score >= 40 ? "text-yellow-600" : "text-red-600"}`}>
                              {bid.ai_score.toFixed(0)}/100
                            </p>
                          </div>
                        )}
                        <Badge variant="outline" className={STATUS_BADGE[bid.status] || ""}>
                          {bid.status.replace("_", " ")}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader><CardTitle>Bid History</CardTitle></CardHeader>
            <CardContent>
              {historyBids.length === 0 ? (
                <p className="text-muted-foreground py-6 text-center">No completed bids yet.</p>
              ) : (
                <div className="space-y-3">
                  {historyBids.map(bid => (
                    <div key={bid.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-3">
                        {bid.status === "awarded"
                          ? <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                          : <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                        }
                        <div>
                          <p className="font-medium">{bid.tender_title}</p>
                          <p className="text-xs text-muted-foreground">{bid.tender_organization} · {new Date(bid.created_at).toLocaleDateString("en-IN")}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-sm">{(bid.amount / 100_000).toFixed(1)} L</p>
                        <Badge variant="outline" className={STATUS_BADGE[bid.status] || ""}>{bid.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Rating Overview</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {profile && (
                  <>
                    <div className="flex items-center gap-4">
                      <span className="text-5xl font-bold">{profile.rating > 0 ? profile.rating.toFixed(1) : "—"}</span>
                      <div>
                        <StarRating rating={profile.rating} />
                        <p className="text-sm text-muted-foreground mt-1">Based on {profile.total_bids} bid{profile.total_bids !== 1 ? "s" : ""}</p>
                      </div>
                    </div>
                    <Progress value={profile.rating * 20} className="h-2" />
                  </>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Win Statistics</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {profile && (
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total Bids</span>
                      <span className="font-medium">{profile.total_bids}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Bids Won</span>
                      <span className="font-medium text-green-600">{profile.won_bids}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Win Rate</span>
                      <span className="font-medium">{profile.win_rate}%</span>
                    </div>
                    <Progress value={profile.win_rate} className="h-2" />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}