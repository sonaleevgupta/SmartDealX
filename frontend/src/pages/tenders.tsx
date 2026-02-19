// frontend/src/pages/tenders.tsx
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiFetch, isAdmin, isLoggedIn } from "@/lib/auth";
import { Search, Calendar, Building2, IndianRupee, Plus, FileText, Loader2 } from "lucide-react";
import { Link } from "wouter";

interface Tender {
  id: string;
  title: string;
  organization: string;
  deadline: string | null;
  budget: number | null;
  status: string;
  category: string;
  description: string;
  bid_count: number;
}

interface TenderForm {
  title: string;
  description: string;
  category: string;
  budget: string;
  deadline: string;
  organization: string;
}

const STATUS_COLOR: Record<string, string> = {
  active: "bg-green-100 text-green-800 border-green-200",
  closed: "bg-gray-100 text-gray-700 border-gray-200",
  awarded: "bg-blue-100 text-blue-800 border-blue-200",
};

const CATEGORIES = ["Construction", "Technology", "Energy", "Supply", "Healthcare", "Education", "Transport", "Other"];

export default function Tenders() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<TenderForm>({
    title: "", description: "", category: "", budget: "", deadline: "", organization: "",
  });

  // Fetch tenders from real API
  const { data: tenders = [], isLoading } = useQuery<Tender[]>({
    queryKey: ["/api/tenders"],
    queryFn: () => apiFetch<Tender[]>("/tenders"),
  });

  // Create tender mutation (admin only)
  const createMutation = useMutation({
    mutationFn: (data: TenderForm) =>
      apiFetch("/tenders", {
        method: "POST",
        body: JSON.stringify({ ...data, budget: parseFloat(data.budget) || null }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/tenders"] });
      toast({ title: "Tender created successfully ✅" });
      setCreateOpen(false);
      setForm({ title: "", description: "", category: "", budget: "", deadline: "", organization: "" });
    },
    onError: (err: Error) => toast({ title: err.message, variant: "destructive" }),
  });

  const filteredTenders = tenders.filter(t => {
    const matchSearch =
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.organization?.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "All" || t.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const allCategories = ["All", ...Array.from(new Set(tenders.map(t => t.category).filter(Boolean)))];

  const formatBudget = (budget: number | null) => {
    if (!budget) return "N/A";
    if (budget >= 10_000_000) return `₹${(budget / 10_000_000).toFixed(1)} Cr`;
    if (budget >= 100_000)    return `₹${(budget / 100_000).toFixed(1)} L`;
    return `₹${budget.toLocaleString()}`;
  };

  const formatDate = (date: string | null) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };

  return (
    <div className="container px-4 py-8 mx-auto md:px-8">
      {/* Header */}
      <div className="flex flex-col mb-8 space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0">
        <div>
          <h1 className="text-3xl font-bold font-heading">Active Tenders</h1>
          <p className="text-muted-foreground">
            {tenders.length} tender{tenders.length !== 1 ? "s" : ""} available
          </p>
        </div>
        {isAdmin() && (
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" /> Post New Tender
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create New Tender</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <Label>Title *</Label>
                  <Input placeholder="Smart City Infrastructure..." value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label>Organization *</Label>
                  <Input placeholder="Mumbai Municipal Corporation" value={form.organization} onChange={e => setForm(p => ({ ...p, organization: e.target.value }))} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Category</Label>
                    <Select value={form.category} onValueChange={v => setForm(p => ({ ...p, category: v }))}>
                      <SelectTrigger><SelectValue placeholder="Pick category" /></SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Budget (₹)</Label>
                    <Input type="number" placeholder="5000000" value={form.budget} onChange={e => setForm(p => ({ ...p, budget: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Deadline</Label>
                  <Input type="datetime-local" value={form.deadline} onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))} />
                </div>
                <div className="space-y-1">
                  <Label>Description</Label>
                  <Textarea rows={3} placeholder="Describe the tender requirements…" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
                </div>
                <Button
                  className="w-full"
                  onClick={() => createMutation.mutate(form)}
                  disabled={createMutation.isPending || !form.title || !form.organization}
                >
                  {createMutation.isPending ? "Creating…" : "Create Tender"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col mb-8 space-y-4 md:flex-row md:space-x-4 md:space-y-0">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tenders or organizations…"
            className="pl-9"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="w-full md:w-[200px]">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              {allCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {/* Empty state */}
      {!isLoading && filteredTenders.length === 0 && (
        <div className="text-center py-20 text-muted-foreground">
          <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-lg">No tenders found</p>
          <p className="text-sm">Try adjusting your filters</p>
        </div>
      )}

      {/* Tender cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredTenders.map(tender => (
          <Card key={tender.id} className="flex flex-col transition-all hover:shadow-md hover:border-primary/50">
            <CardHeader>
              <div className="flex justify-between items-start mb-2">
                <Badge
                  variant="outline"
                  className={STATUS_COLOR[tender.status] || "bg-gray-100 text-gray-700"}
                >
                  {tender.status.charAt(0).toUpperCase() + tender.status.slice(1)}
                </Badge>
                <span className="text-xs text-muted-foreground font-mono">{tender.category}</span>
              </div>
              <CardTitle className="line-clamp-2">{tender.title}</CardTitle>
              <CardDescription className="flex items-center mt-1">
                <Building2 className="w-3 h-3 mr-1" />
                {tender.organization}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1">
              <p className="text-sm text-muted-foreground mb-4 line-clamp-3">{tender.description}</p>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center text-foreground font-medium">
                  <IndianRupee className="w-4 h-4 mr-1 text-muted-foreground" />
                  {formatBudget(tender.budget)}
                </div>
                <div className="flex items-center text-muted-foreground">
                  <Calendar className="w-4 h-4 mr-1" />
                  {formatDate(tender.deadline)}
                </div>
              </div>
            </CardContent>
            <CardFooter className="pt-0 gap-2">
              <div className="flex-1 text-xs text-muted-foreground">
                {tender.bid_count} bid{tender.bid_count !== 1 ? "s" : ""} submitted
              </div>
              {isLoggedIn() && (
                <Link href={`/vendor`}>
                  <Button size="sm" variant="outline" disabled={tender.status !== "active"}>
                    {tender.status === "active" ? "Bid Now" : "Closed"}
                  </Button>
                </Link>
              )}
              {!isLoggedIn() && (
                <Link href="/login">
                  <Button size="sm" variant="outline">Login to Bid</Button>
                </Link>
              )}
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}