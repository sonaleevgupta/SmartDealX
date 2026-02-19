// frontend/src/pages/property-compare.tsx
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/auth";
import {
  MapPin, BedDouble, Bath, Maximize2, Star, Phone, Mail,
  MessageSquare, User, Building2, CheckCircle2, Loader2,
  Search, ChevronLeft, ChevronRight, X, Sparkles,
  SlidersHorizontal, Trophy, ThumbsUp, AlertCircle, ArrowRight,
  Play, Image as ImageIcon
} from "lucide-react";

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Property {
  id: string;
  name: string;
  location: string;
  price: number;
  area_sqft: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  image_url: string;
  images?: string[];
  video?: string;
  rating: number;
  type?: string;
  furnishing?: string;
  age?: string;
}
interface ContactForm { name: string; email: string; phone: string; message: string; }
interface AIResult { rank: number; property: Property; score: number; verdict: string; pros: string[]; cons: string[]; }

// ─── ALL IMAGES use Pexels CDN direct links — permanently stable, no auth needed
// Format: https://images.pexels.com/photos/{id}/pexels-photo-{id}.jpeg?auto=compress&cs=tinysrgb&w=800
const PX = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`;

const STATIC_PROPERTIES: Property[] = [
  {
    id: "1",
    name: "Skyline Heights – 3BHK",
    location: "Andheri West, Mumbai",
    price: 35_000_000, area_sqft: 1450, bedrooms: 3, bathrooms: 2, rating: 4.5,
    type: "Apartment", furnishing: "Semi-Furnished", age: "< 5 years",
    amenities: ["Gym", "Pool", "Parking", "24/7 Security", "Club House"],
    image_url: PX(1732414),
    video: "w3jLJU7DT5E",
    images: [PX(1732414), PX(2121121), PX(1571460), PX(276724)],
  },
  {
    id: "2",
    name: "Green Valley Villa",
    location: "Lonavala, Pune",
    price: 42_000_000, area_sqft: 3200, bedrooms: 4, bathrooms: 3, rating: 4.8,
    type: "Villa", furnishing: "Furnished", age: "New",
    amenities: ["Garden", "Pool", "Parking", "Terrace", "Modular Kitchen", "Solar Power"],
    image_url: PX(1396122),
    video: "ysz5S6PUM-U",
    images: [PX(1396122), PX(2119713), PX(259588), PX(280229)],
  },
  {
    id: "3",
    name: "Urban Space Apartments",
    location: "Hinjewadi, Pune",
    price: 12_000_000, area_sqft: 950, bedrooms: 2, bathrooms: 1, rating: 4.0,
    type: "Apartment", furnishing: "Unfurnished", age: "5-10 years",
    amenities: ["Gym", "Power Backup", "Parking", "CCTV"],
    image_url: PX(1571453),
    video: "Ilg3gCDuDvk",
    images: [PX(1571453), PX(2029694), PX(439391), PX(1643383)],
  },
  {
    id: "4",
    name: "Royal Residency Penthouse",
    location: "Bandra, Mumbai",
    price: 95_000_000, area_sqft: 4500, bedrooms: 5, bathrooms: 4, rating: 4.9,
    type: "Penthouse", furnishing: "Furnished", age: "New",
    amenities: ["Private Pool", "Home Theatre", "Gym", "Concierge", "Sea View", "Helipad"],
    image_url: PX(2724749),
    video: "ry-3WDYVE9Q",
    images: [PX(2724749), PX(2091166), PX(1648776), PX(2635038)],
  },
  {
    id: "5",
    name: "Harmony Heights – 2BHK",
    location: "Thane West, Mumbai",
    price: 18_500_000, area_sqft: 1100, bedrooms: 2, bathrooms: 2, rating: 4.2,
    type: "Apartment", furnishing: "Semi-Furnished", age: "< 5 years",
    amenities: ["Gym", "Children's Play Area", "Parking", "24/7 Security", "Jogging Track"],
    image_url: PX(1918291),
    video: "8ixFB4jaFH0",
    images: [PX(1918291), PX(2062431), PX(1571452), PX(2986011)],
  },
  {
    id: "6",
    name: "Tech Park Studio",
    location: "Whitefield, Bangalore",
    price: 8_200_000, area_sqft: 550, bedrooms: 1, bathrooms: 1, rating: 3.8,
    type: "Studio", furnishing: "Furnished", age: "New",
    amenities: ["Co-working Space", "Gym", "Cafeteria", "High-Speed WiFi", "Parking"],
    image_url: PX(1643384),
    video: "7-bMVUGH5bs",
    images: [PX(1643384), PX(2251247), PX(1457842), PX(2737009)],
  },
  {
    id: "7",
    name: "Lakeside Villas",
    location: "Powai, Mumbai",
    price: 55_000_000, area_sqft: 2800, bedrooms: 4, bathrooms: 3, rating: 4.6,
    type: "Villa", furnishing: "Semi-Furnished", age: "< 5 years",
    amenities: ["Lake View", "Private Garden", "Pool", "Gym", "Club House", "EV Charging"],
    image_url: PX(2476756),
    video: "r3Y4JNHkUSg",
    images: [PX(2476756), PX(1105754), PX(2988232), PX(2096983)],
  },
  {
    id: "8",
    name: "Sunrise Enclave – 3BHK",
    location: "Navi Mumbai",
    price: 22_000_000, area_sqft: 1350, bedrooms: 3, bathrooms: 2, rating: 4.1,
    type: "Apartment", furnishing: "Unfurnished", age: "5-10 years",
    amenities: ["Gym", "Swimming Pool", "Parking", "Garden", "Security"],
    image_url: PX(2102587),
    video: "OcxcvBbMCFE",
    images: [PX(2102587), PX(1571458), PX(2988231), PX(3288104)],
  },
  {
    id: "9",
    name: "Garden City Homes",
    location: "Electronic City, Bangalore",
    price: 6_500_000, area_sqft: 780, bedrooms: 2, bathrooms: 1, rating: 3.9,
    type: "Apartment", furnishing: "Semi-Furnished", age: "New",
    amenities: ["Garden", "Parking", "CCTV", "Power Backup", "Intercom"],
    image_url: PX(2244729),
    video: "hTed67LGSHI",
    images: [PX(2244729), PX(1974596), PX(2631746), PX(2462015)],
  },
];

// ─── AI Engine ──────────────────────────────────────────────────────────────────
function aiEvaluate(properties: Property[], prefs: { location: string; maxPrice: number; minBeds: number; amenities: string[] }): AIResult[] {
  const scored = properties.map(p => {
    let score = 0; const pros: string[] = []; const cons: string[] = [];
    if (prefs.location && p.location.toLowerCase().includes(prefs.location.toLowerCase())) { score += 30; pros.push(`Located in ${p.location}`); }
    else if (prefs.location) cons.push("Not in preferred location");
    const ratio = p.price / prefs.maxPrice;
    if (ratio <= 0.6) { score += 25; pros.push("Significantly under budget"); }
    else if (ratio <= 0.8) { score += 20; pros.push("Well within budget"); }
    else if (ratio <= 1.0) { score += 12; pros.push("Within budget"); }
    else cons.push("Exceeds budget");
    if (p.bedrooms >= prefs.minBeds) { score += 15; pros.push(`${p.bedrooms} bedrooms meets requirement`); }
    else cons.push(`Only ${p.bedrooms} bedrooms (need ${prefs.minBeds})`);
    score += Math.round(p.rating * 3);
    if (p.rating >= 4.5) pros.push("Highly rated property");
    else if (p.rating < 4.0) cons.push("Below average rating");
    if (prefs.amenities.length > 0) {
      const matched = prefs.amenities.filter(a => p.amenities.some(pa => pa.toLowerCase().includes(a.toLowerCase())));
      score += Math.round((matched.length / prefs.amenities.length) * 15);
      if (matched.length > 0) pros.push(`Has: ${matched.join(", ")}`);
      const missing = prefs.amenities.filter(a => !p.amenities.some(pa => pa.toLowerCase().includes(a.toLowerCase())));
      if (missing.length > 0) cons.push(`Missing: ${missing.join(", ")}`);
    }
    if (p.price / p.area_sqft < 10000) { score += 5; pros.push("Excellent price per sq.ft"); }
    return { property: p, score: Math.min(100, score), pros, cons, rank: 0, verdict: "" };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((r, i) => ({ ...r, rank: i + 1, verdict: i === 0 ? "Best Match" : i === 1 ? "Runner Up" : i === 2 ? "Good Option" : "Consider" }));
}

// ─── Media Slideshow ────────────────────────────────────────────────────────────
function MediaSlideshow({ images, name, videoId }: { images: string[]; name: string; videoId?: string }) {
  const [cur, setCur] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const imgs = images?.length > 0 ? images : [PX(1732414)];

  return (
    <div className="relative overflow-hidden bg-slate-900 group" style={{ aspectRatio: "16/9" }}>

      {/* Images */}
      {!showVideo && imgs.map((src, i) => (
        <img key={i} src={src} alt={`${name} photo ${i + 1}`}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${i === cur ? "opacity-100" : "opacity-0"}`} />
      ))}

      {/* YouTube embed */}
      {showVideo && videoId && (
        <iframe
          src={`https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&rel=0&modestbranding=1&showinfo=0`}
          className="absolute inset-0 w-full h-full border-0"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          title={`${name} video tour`}
        />
      )}

      {/* Top badge row */}
      <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
        {!showVideo && (
          <span className="bg-black/60 text-white text-xs px-2 py-0.5 rounded-full backdrop-blur-sm">
            {cur + 1} / {imgs.length}
          </span>
        )}
        {showVideo && (
          <span className="bg-red-600 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
            <Play className="w-2.5 h-2.5 fill-white" /> LIVE TOUR
          </span>
        )}
        {videoId && (
          <button
            onClick={e => { e.stopPropagation(); setShowVideo(v => !v); }}
            className={`flex items-center gap-1 text-xs px-3 py-1 rounded-full transition-all font-medium ${showVideo ? "bg-white/90 text-black hover:bg-white" : "bg-red-600 hover:bg-red-700 text-white"}`}
          >
            {showVideo ? <><ImageIcon className="w-3 h-3" /> Photos</> : <><Play className="w-3 h-3 fill-white" /> Video Tour</>}
          </button>
        )}
      </div>

      {/* Prev / Next arrows */}
      {!showVideo && imgs.length > 1 && (
        <>
          <button
            onClick={e => { e.stopPropagation(); setCur(c => (c - 1 + imgs.length) % imgs.length); }}
            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
          ><ChevronLeft className="w-4 h-4" /></button>
          <button
            onClick={e => { e.stopPropagation(); setCur(c => (c + 1) % imgs.length); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"
          ><ChevronRight className="w-4 h-4" /></button>
        </>
      )}

      {/* Dot indicators */}
      {!showVideo && imgs.length > 1 && (
        <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5">
          {imgs.map((_, i) => (
            <button key={i} onClick={e => { e.stopPropagation(); setCur(i); }}
              className={`h-1.5 rounded-full transition-all ${i === cur ? "bg-white w-5" : "bg-white/50 w-1.5"}`} />
          ))}
        </div>
      )}

      {/* Thumbnail strip at bottom */}
      {!showVideo && imgs.length > 1 && (
        <div className="absolute bottom-0 left-0 right-0 flex gap-1 p-1 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pt-6">
          {imgs.map((src, i) => (
            <button key={i} onClick={e => { e.stopPropagation(); setCur(i); }}
              className={`relative h-10 flex-1 rounded overflow-hidden border-2 transition-all ${i === cur ? "border-white" : "border-transparent opacity-60 hover:opacity-90"}`}>
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(s => (
        <Star key={s} className={`w-3.5 h-3.5 ${s <= Math.round(rating) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/25"}`} />
      ))}
      <span className="ml-1 text-sm font-semibold">{rating.toFixed(1)}</span>
    </div>
  );
}
const fp = (p: number) => p >= 10_000_000 ? `₹${(p/10_000_000).toFixed(2)} Cr` : p >= 100_000 ? `₹${(p/100_000).toFixed(1)} L` : `₹${p.toLocaleString()}`;

const EMPTY_FORM: ContactForm = { name: "", email: "", phone: "", message: "" };
const ALL_AMENITIES = ["Gym", "Pool", "Parking", "Garden", "Security", "Terrace", "Club House", "WiFi"];

// ─── Main ───────────────────────────────────────────────────────────────────────
export default function PropertyCompare() {
  const { toast } = useToast();
  const { data: apiProps = [] } = useQuery<Property[]>({ queryKey: ["/api/properties"], queryFn: () => apiFetch<Property[]>("/properties") });
  const properties: Property[] = apiProps.length > 0 ? apiProps.map(p => ({ ...p, images: [p.image_url] })) : STATIC_PROPERTIES;

  const [prop1Id, setProp1Id] = useState(properties[0]?.id ?? "");
  const [prop2Id, setProp2Id] = useState(properties[1]?.id ?? "");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("All");
  const [filterBeds, setFilterBeds] = useState("Any");
  const [priceRange, setPriceRange] = useState([0, 100_000_000]);
  const [showFilters, setShowFilters] = useState(false);
  const [searchResults, setSearchResults] = useState<Property[] | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrefs, setAiPrefs] = useState({ location: "", maxPrice: 50_000_000, minBeds: 2, amenities: [] as string[] });
  const [aiResults, setAiResults] = useState<AIResult[] | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactProp, setContactProp] = useState<Property | null>(null);
  const [form, setForm] = useState<ContactForm>(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);

  const doSearch = () => {
    const t = searchTerm.trim().toLowerCase();
    const r = properties.filter(p =>
      (!t || p.name.toLowerCase().includes(t) || p.location.toLowerCase().includes(t)) &&
      (filterType === "All" || p.type === filterType) &&
      (filterBeds === "Any" || p.bedrooms >= parseInt(filterBeds)) &&
      (p.price >= priceRange[0] && p.price <= priceRange[1])
    );
    setSearchResults(r);
    toast({ title: `Found ${r.length} propert${r.length !== 1 ? "ies" : "y"}` });
  };
  const clearSearch = () => { setSearchResults(null); setSearchTerm(""); setFilterType("All"); setFilterBeds("Any"); setPriceRange([0, 100_000_000]); };
  const runAI = async () => { setAiLoading(true); await new Promise(r => setTimeout(r, 1400)); setAiResults(aiEvaluate(properties, aiPrefs)); setAiLoading(false); };
  const openContact = (p: Property) => { setContactProp(p); setForm({ ...EMPTY_FORM, message: `Hi, I am interested in "${p.name}" at ${p.location}. Please share more details.` }); setSubmitted(false); setContactOpen(true); };
  const submitContact = async (e: React.FormEvent) => { e.preventDefault(); if (!form.name || !form.email || !form.phone) { toast({ title: "Fill all required fields", variant: "destructive" }); return; } setSending(true); await new Promise(r => setTimeout(r, 1100)); setSending(false); setSubmitted(true); toast({ title: "✅ Message sent! Agent will contact you soon." }); };
  const toggleAmenity = (a: string) => setAiPrefs(p => ({ ...p, amenities: p.amenities.includes(a) ? p.amenities.filter(x => x !== a) : [...p.amenities, a] }));

  const p1 = properties.find(p => p.id === prop1Id);
  const p2 = properties.find(p => p.id === prop2Id);
  const rows = p1 && p2 ? [
    { label: "Price",        v1: fp(p1.price),                                              v2: fp(p2.price),                                              hi: true,  better: p1.price < p2.price ? 1 : p2.price < p1.price ? 2 : 0 },
    { label: "Location",     v1: p1.location,                                                v2: p2.location,                                                hi: false, better: 0 },
    { label: "Type",         v1: p1.type ?? "—",                                             v2: p2.type ?? "—",                                             hi: false, better: 0 },
    { label: "Area (sq.ft)", v1: p1.area_sqft.toLocaleString(),                              v2: p2.area_sqft.toLocaleString(),                              hi: false, better: p1.area_sqft > p2.area_sqft ? 1 : p2.area_sqft > p1.area_sqft ? 2 : 0 },
    { label: "Bedrooms",     v1: p1.bedrooms.toString(),                                     v2: p2.bedrooms.toString(),                                     hi: false, better: p1.bedrooms > p2.bedrooms ? 1 : p2.bedrooms > p1.bedrooms ? 2 : 0 },
    { label: "Bathrooms",    v1: p1.bathrooms.toString(),                                    v2: p2.bathrooms.toString(),                                    hi: false, better: 0 },
    { label: "Furnishing",   v1: p1.furnishing ?? "—",                                       v2: p2.furnishing ?? "—",                                       hi: false, better: 0 },
    { label: "Age",          v1: p1.age ?? "—",                                              v2: p2.age ?? "—",                                              hi: false, better: 0 },
    { label: "Rating",       v1: `${p1.rating}/5`,                                           v2: `${p2.rating}/5`,                                           hi: false, better: p1.rating > p2.rating ? 1 : p2.rating > p1.rating ? 2 : 0 },
    { label: "₹ / sq.ft",   v1: `₹${Math.round(p1.price/p1.area_sqft).toLocaleString()}`,  v2: `₹${Math.round(p2.price/p2.area_sqft).toLocaleString()}`,  hi: false, better: (p1.price/p1.area_sqft) < (p2.price/p2.area_sqft) ? 1 : 2 },
  ] : [];

  return (
    <div className="container px-4 py-8 mx-auto md:px-8 space-y-10">

      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold font-heading">Smart Property Comparison</h1>
        <p className="text-muted-foreground">Search, filter, compare side-by-side with photo slideshows, video tours, and AI scoring.</p>
      </div>

      {/* Search bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by name or city — Mumbai, Pune, Bangalore…" className="pl-9 h-11"
              value={searchTerm} onChange={e => setSearchTerm(e.target.value)} onKeyDown={e => e.key === "Enter" && doSearch()} />
          </div>
          <Button variant="outline" className="h-11 gap-2" onClick={() => setShowFilters(f => !f)}>
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </Button>
          <Button className="h-11 gap-2 px-6" onClick={doSearch}><Search className="w-4 h-4" /> Search</Button>
          <Button variant="outline" className="h-11 gap-2 border-primary text-primary hover:bg-primary hover:text-primary-foreground"
            onClick={() => { setAiResults(null); setAiOpen(true); }}>
            <Sparkles className="w-4 h-4" /> AI Evaluation
          </Button>
        </div>

        {/* Filter panel */}
        {showFilters && (
          <div className="grid gap-4 p-5 border rounded-2xl bg-muted/40 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide">Type</Label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{["All","Apartment","Villa","Penthouse","Studio"].map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide">Min Bedrooms</Label>
              <Select value={filterBeds} onValueChange={setFilterBeds}>
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>{["Any","1","2","3","4","5"].map(b => <SelectItem key={b} value={b}>{b === "Any" ? "Any" : `${b}+`}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold uppercase tracking-wide">
                Price Range &nbsp;<span className="text-primary normal-case font-bold">{fp(priceRange[0])} – {fp(priceRange[1])}</span>
              </Label>
              <Slider min={0} max={100_000_000} step={500_000} value={priceRange} onValueChange={v => setPriceRange(v as [number, number])} className="mt-3" />
            </div>
            <div className="md:col-span-4 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={clearSearch}><X className="w-3 h-3 mr-1" />Clear</Button>
              <Button size="sm" onClick={doSearch}>Apply</Button>
            </div>
          </div>
        )}

        {searchResults !== null && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground"><b>{searchResults.length}</b> results found</span>
            <Button variant="ghost" size="sm" onClick={clearSearch} className="gap-1 text-xs text-muted-foreground"><X className="w-3 h-3" />Clear</Button>
          </div>
        )}
      </div>

      {/* Search results grid */}
      {searchResults !== null && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {searchResults.length === 0 ? (
            <div className="col-span-3 text-center py-16 text-muted-foreground">
              <Search className="w-10 h-10 mx-auto mb-3 opacity-25" />
              <p className="font-medium">No properties match your search.</p>
              <Button variant="outline" className="mt-4" onClick={clearSearch}>Clear filters</Button>
            </div>
          ) : searchResults.map(p => (
            <Card key={p.id} className="overflow-hidden hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5">
              <MediaSlideshow images={p.images ?? [p.image_url]} name={p.name} videoId={p.video} />
              <CardContent className="p-4 space-y-3">
                <div>
                  <p className="font-bold text-base">{p.name}</p>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3 shrink-0" />{p.location}</p>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xl font-bold text-primary">{fp(p.price)}</span>
                  <StarRating rating={p.rating} />
                </div>
                <div className="flex gap-3 text-xs text-muted-foreground flex-wrap">
                  <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" />{p.bedrooms} Beds</span>
                  <span className="flex items-center gap-1"><Bath className="w-3.5 h-3.5" />{p.bathrooms} Baths</span>
                  <span className="flex items-center gap-1"><Maximize2 className="w-3.5 h-3.5" />{p.area_sqft.toLocaleString()} sq.ft</span>
                  {p.type && <Badge variant="outline" className="text-xs py-0 h-5">{p.type}</Badge>}
                </div>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="outline" className="flex-1 text-xs h-8" onClick={() => { setProp1Id(p.id); setSearchResults(null); setTimeout(() => window.scrollTo({ top: 700, behavior: "smooth" }), 100); }}>Set A</Button>
                  <Button size="sm" variant="outline" className="flex-1 text-xs h-8" onClick={() => { setProp2Id(p.id); setSearchResults(null); setTimeout(() => window.scrollTo({ top: 700, behavior: "smooth" }), 100); }}>Set B</Button>
                  <Button size="sm" className="flex-1 text-xs h-8 gap-1" onClick={() => openContact(p)}><MessageSquare className="w-3 h-3" />Contact</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Side by Side ─────────────────────────────────────────────────────── */}
      <div>
        <h2 className="text-xl font-bold mb-4">Compare Side by Side</h2>
        <div className="grid gap-6 md:grid-cols-2">
          {([{ label: "Property A", id: prop1Id, setId: setProp1Id, prop: p1 },
             { label: "Property B", id: prop2Id, setId: setProp2Id, prop: p2 }] as const).map(({ label, id, setId, prop }) => (
            <Card key={label} className="overflow-hidden border-2 border-primary/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{label}</CardTitle>
                <Select value={id} onValueChange={setId as (v: string) => void}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{properties.map(p => <SelectItem key={p.id} value={p.id}>{p.name} · {p.location}</SelectItem>)}</SelectContent>
                </Select>
              </CardHeader>
              <CardContent className="p-0">
                {prop && (
                  <>
                    <MediaSlideshow images={prop.images ?? [prop.image_url]} name={prop.name} videoId={prop.video} />
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-2xl font-bold text-primary">{fp(prop.price)}</span>
                        <StarRating rating={prop.rating} />
                      </div>
                      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><BedDouble className="w-4 h-4" />{prop.bedrooms} Beds</span>
                        <span className="flex items-center gap-1"><Bath className="w-4 h-4" />{prop.bathrooms} Baths</span>
                        <span className="flex items-center gap-1"><Maximize2 className="w-4 h-4" />{prop.area_sqft.toLocaleString()} sq.ft</span>
                        {prop.type && <Badge variant="outline" className="text-xs">{prop.type}</Badge>}
                        {prop.furnishing && <Badge variant="secondary" className="text-xs">{prop.furnishing}</Badge>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {prop.amenities.map((a, i) => <Badge key={i} variant="secondary" className="text-xs">{a}</Badge>)}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Comparison table */}
      {p1 && p2 && (
        <div className="border rounded-2xl overflow-hidden shadow-lg">
          <div className="grid grid-cols-3 bg-muted/60 p-4 font-bold border-b">
            <div className="text-muted-foreground text-sm">Feature</div>
            <div className="text-center text-primary text-sm truncate">{p1.name}</div>
            <div className="text-center text-primary text-sm truncate">{p2.name}</div>
          </div>
          {rows.map((row, i) => (
            <div key={i} className={`grid grid-cols-3 px-4 py-3.5 border-b last:border-0 hover:bg-muted/20 transition-colors ${row.hi ? "bg-primary/5 font-semibold" : ""}`}>
              <div className="text-muted-foreground text-sm font-medium">{row.label}</div>
              <div className={`text-center flex items-center justify-center gap-1.5 text-sm ${row.better === 1 ? "text-green-600 font-bold" : ""}`}>
                {row.better === 1 && <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0" />}{row.v1}
              </div>
              <div className={`text-center flex items-center justify-center gap-1.5 text-sm ${row.better === 2 ? "text-green-600 font-bold" : ""}`}>
                {row.better === 2 && <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0" />}{row.v2}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-3 p-5 bg-muted/30 gap-3">
            <div className="flex items-center text-sm text-muted-foreground font-medium"><Phone className="w-4 h-4 mr-2" />Interested?</div>
            <Button className="gap-2" onClick={() => openContact(p1)}><MessageSquare className="w-4 h-4" />Contact Agent</Button>
            <Button className="gap-2" onClick={() => openContact(p2)}><MessageSquare className="w-4 h-4" />Contact Agent</Button>
          </div>
        </div>
      )}

      {/* ── AI Evaluation Dialog ──────────────────────────────────────────────── */}
      <Dialog open={aiOpen} onOpenChange={open => { setAiOpen(open); if (!open) setAiResults(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg"><Sparkles className="w-5 h-5 text-primary" />AI Property Evaluation</DialogTitle>
            <DialogDescription>Tell us your preferences — AI will score and rank all {properties.length} properties instantly.</DialogDescription>
          </DialogHeader>
          {!aiResults ? (
            <div className="space-y-5 pt-2">
              <div className="space-y-1.5">
                <Label>Preferred Location</Label>
                <div className="relative"><MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-9" placeholder="e.g. Mumbai, Pune, Bangalore" value={aiPrefs.location} onChange={e => setAiPrefs(p => ({ ...p, location: e.target.value }))} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Maximum Budget &nbsp;<span className="text-primary font-bold">{fp(aiPrefs.maxPrice)}</span></Label>
                <Slider min={1_000_000} max={100_000_000} step={500_000} value={[aiPrefs.maxPrice]} onValueChange={([v]) => setAiPrefs(p => ({ ...p, maxPrice: v }))} />
                <div className="flex justify-between text-xs text-muted-foreground"><span>₹10 L</span><span>₹10 Cr</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>Minimum Bedrooms</Label>
                <Select value={aiPrefs.minBeds.toString()} onValueChange={v => setAiPrefs(p => ({ ...p, minBeds: parseInt(v) }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{[1,2,3,4,5].map(n => <SelectItem key={n} value={n.toString()}>{n}+ Bedrooms</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Must-have Amenities</Label>
                <div className="flex flex-wrap gap-2">
                  {ALL_AMENITIES.map(a => (
                    <button key={a} type="button" onClick={() => toggleAmenity(a)}
                      className={`text-sm px-3 py-1.5 rounded-full border transition-all ${aiPrefs.amenities.includes(a) ? "bg-primary text-primary-foreground border-primary shadow-sm" : "border-border hover:border-primary hover:text-primary"}`}>
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <Button className="w-full h-12 gap-2 text-base" onClick={runAI} disabled={aiLoading}>
                {aiLoading ? <><Loader2 className="w-5 h-5 animate-spin" />Scoring {properties.length} properties…</> : <><Sparkles className="w-5 h-5" />Run AI Evaluation</>}
              </Button>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Ranked <b>{aiResults.length}</b> properties · highest score wins</p>
                <Button variant="ghost" size="sm" onClick={() => setAiResults(null)} className="gap-1 text-xs"><ArrowRight className="w-3 h-3 rotate-180" />Redo</Button>
              </div>
              {aiResults.slice(0, 6).map((r, i) => (
                <div key={r.property.id} className={`border rounded-xl overflow-hidden ${i === 0 ? "border-primary/50 shadow-md" : ""}`}>
                  <div className="flex items-center gap-4 p-4">
                    <img src={r.property.image_url} alt={r.property.name} className="w-20 h-16 rounded-xl object-cover shrink-0 shadow-sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${i === 0 ? "bg-primary text-primary-foreground" : i === 1 ? "bg-blue-100 text-blue-700" : "bg-muted text-muted-foreground"}`}>
                          #{r.rank} {r.verdict}
                        </span>
                        {i === 0 && <Trophy className="w-4 h-4 text-yellow-500" />}
                      </div>
                      <p className="font-bold truncate">{r.property.name}</p>
                      <p className="text-sm text-muted-foreground">{r.property.location} · {fp(r.property.price)}</p>
                    </div>
                    <div className="text-center shrink-0 bg-muted/50 rounded-xl px-3 py-2">
                      <p className={`text-3xl font-black ${r.score >= 70 ? "text-green-600" : r.score >= 40 ? "text-yellow-600" : "text-red-500"}`}>{r.score}</p>
                      <p className="text-xs text-muted-foreground font-medium">/ 100</p>
                    </div>
                  </div>
                  {(r.pros.length > 0 || r.cons.length > 0) && (
                    <div className="grid grid-cols-2 gap-3 px-4 pb-3 border-t pt-3 bg-muted/20">
                      <div className="space-y-1">{r.pros.slice(0,3).map((pro,j) => <p key={j} className="text-xs text-green-700 flex items-start gap-1.5"><ThumbsUp className="w-3 h-3 shrink-0 mt-0.5" />{pro}</p>)}</div>
                      <div className="space-y-1">{r.cons.slice(0,2).map((con,j) => <p key={j} className="text-xs text-red-600 flex items-start gap-1.5"><AlertCircle className="w-3 h-3 shrink-0 mt-0.5" />{con}</p>)}</div>
                    </div>
                  )}
                  <div className="flex gap-2 p-3 border-t">
                    <Button size="sm" variant="outline" className="text-xs flex-1 h-8" onClick={() => { setProp1Id(r.property.id); setAiOpen(false); setTimeout(() => window.scrollTo({ top: 700, behavior: "smooth" }), 100); }}>Set as A</Button>
                    <Button size="sm" variant="outline" className="text-xs flex-1 h-8" onClick={() => { setProp2Id(r.property.id); setAiOpen(false); setTimeout(() => window.scrollTo({ top: 700, behavior: "smooth" }), 100); }}>Set as B</Button>
                    <Button size="sm" className="text-xs flex-1 h-8 gap-1" onClick={() => { setAiOpen(false); openContact(r.property); }}><MessageSquare className="w-3 h-3" />Contact</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Contact Dialog ────────────────────────────────────────────────────── */}
      <Dialog open={contactOpen} onOpenChange={open => { setContactOpen(open); if (!open) setSubmitted(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Building2 className="w-5 h-5 text-primary" />Contact Agent</DialogTitle>
            <DialogDescription>Enquiring about <b>{contactProp?.name}</b> · {contactProp?.location}</DialogDescription>
          </DialogHeader>
          {contactProp && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border">
              <img src={contactProp.image_url} alt={contactProp.name} className="w-16 h-16 rounded-lg object-cover shrink-0" />
              <div>
                <p className="font-bold text-sm">{contactProp.name}</p>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><MapPin className="w-3 h-3" />{contactProp.location}</p>
                <p className="text-sm font-bold text-primary mt-1">{fp(contactProp.price)}</p>
              </div>
            </div>
          )}
          {submitted ? (
            <div className="text-center py-8 space-y-3">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto"><CheckCircle2 className="w-8 h-8 text-green-600" /></div>
              <h3 className="text-lg font-bold">Message Sent!</h3>
              <p className="text-muted-foreground text-sm">Our agent will reach out to you within 24 hours.</p>
              <Button variant="outline" onClick={() => setContactOpen(false)}>Close</Button>
            </div>
          ) : (
            <form onSubmit={submitContact} className="space-y-4 pt-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Full Name *</Label>
                  <div className="relative"><User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Raj Sharma" className="pl-9" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
                  </div>
                </div>
                <div className="space-y-1.5"><Label>Phone *</Label>
                  <div className="relative"><Phone className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input placeholder="+91 98765 43210" className="pl-9" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} required />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5"><Label>Email *</Label>
                <div className="relative"><Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input type="email" placeholder="you@example.com" className="pl-9" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required />
                </div>
              </div>
              <div className="space-y-1.5"><Label>Message</Label>
                <Textarea rows={3} value={form.message} onChange={e => setForm(p => ({ ...p, message: e.target.value }))} />
              </div>
              <div className="flex flex-wrap gap-2">
                {["Schedule a site visit","Request floor plan","Ask about loan options","Price negotiation"].map(q => (
                  <button key={q} type="button" onClick={() => setForm(p => ({ ...p, message: q }))}
                    className="text-xs px-2.5 py-1 rounded-full border hover:border-primary hover:text-primary transition-colors">{q}</button>
                ))}
              </div>
              <Button type="submit" className="w-full h-11 gap-2" disabled={sending}>
                {sending ? <><Loader2 className="w-4 h-4 animate-spin" />Sending…</> : <><MessageSquare className="w-4 h-4" />Send Message</>}
              </Button>
              <p className="text-xs text-center text-muted-foreground">By submitting, you agree to be contacted by our agent.</p>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}