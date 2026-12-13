"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function sanctumFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-Requested-With", "XMLHttpRequest");

  const token = localStorage.getItem("lostandfound_token");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  return fetch(`${API_URL}${path}`, { ...init, headers });
}

type Item = {
  id: number;
  name: string;
  category: string;
  location: string;
  date: string;
  age: string;
  kind?: "found" | "lost";
  status: "Found" | "Recently found" | "Lost" | "Founded" | "Returned";
  image?: string | null;
  can_update_status?: boolean;
  description: string;
  tone: string;
  icon: string;
  saved?: boolean;
};

type MatchSuggestion = {
  item: Pick<Item, "id" | "name" | "category" | "location" | "description" | "tone" | "icon">;
  score: number;
  reasons: string[];
};

const fallbackItems: Item[] = [
  { id: 1, name: "Silver MacBook charger", category: "Electronics", location: "Powell Library · 2nd floor", date: "Today, 9:42 AM", age: "12 min ago", status: "Recently found", description: "USB-C power adapter with a small blue sticker on the side.", tone: "blue", icon: "⌁" },
  { id: 2, name: "Black canvas tote bag", category: "Bags", location: "Kerckhoff Coffee House", date: "Today, 8:10 AM", age: "2 hrs ago", status: "Found", description: "Has a yellow paperback, a water bottle, and a set of keys inside.", tone: "gold", icon: "▱" },
  { id: 3, name: "Gold hoop earring", category: "Jewelry", location: "Royce Hall · North steps", date: "Yesterday, 4:26 PM", age: "18 hrs ago", status: "Found", description: "Single small hoop with a tiny textured detail around the edge.", tone: "rose", icon: "◌" },
  { id: 4, name: "Blue Hydro Flask", category: "Drinkware", location: "John Wooden Center", date: "Yesterday, 1:03 PM", age: "1 day ago", status: "Found", description: "24 oz bottle with a white mountain decal and a few scuffs.", tone: "mint", icon: "◒" },
  { id: 5, name: "Student ID card", category: "Cards & IDs", location: "Sunset Village", date: "Mon, 11:18 AM", age: "2 days ago", status: "Found", description: "Name is visible. The card is being held securely at the front desk.", tone: "ink", icon: "▣" },
  { id: 6, name: "Green knit scarf", category: "Clothing", location: "Bunche Hall · Room 315", date: "Sun, 3:51 PM", age: "3 days ago", status: "Found", description: "Forest green scarf with a soft ribbed texture and fringe ends.", tone: "green", icon: "≋" },
];

const categories = ["All items", "Electronics", "Bags", "Cards & IDs", "Clothing", "Drinkware", "Jewelry", "Others"];

function Mark() {
  return <span className="mark" aria-hidden="true"><span /></span>;
}

function Arrow() {
  return <span aria-hidden="true" className="arrow">↗</span>;
}

export default function Home() {
  const [items, setItems] = useState<Item[]>(fallbackItems);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All items");
  const [saved, setSaved] = useState<number[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [matchSuggestions, setMatchSuggestions] = useState<MatchSuggestion[]>([]);
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signingUp, setSigningUp] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [loadingItems, setLoadingItems] = useState(true);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [imageZoom, setImageZoom] = useState(1);

  useEffect(() => {
    const loadSessionAndItems = async () => {
      try {
        const [itemsResponse, userResponse] = await Promise.all([
          fetch(`${API_URL}/api/items`),
          sanctumFetch("/api/user"),
        ]);
        if (itemsResponse.ok) {
          const payload = await itemsResponse.json();
          if (Array.isArray(payload.data)) {
            setItems(payload.data);
            setSaved(payload.data.filter((item: Item) => item.saved).map((item: Item) => item.id));
          }
        }
        if (userResponse.ok) {
          const payload = await userResponse.json();
          setUser(payload.user?.name ?? null);
        }
      } finally {
        setLoadingItems(false);
      }
    };
    void loadSessionAndItems();
  }, []);

  const filteredItems = useMemo(() => {
    const normalized = query.toLowerCase().trim();
    return items.filter((item) => {
      const matchesCategory = category === "All items" || item.category === category;
      const matchesQuery = !normalized || [item.name, item.category, item.location, item.description].some((value) => String(value ?? "").toLowerCase().includes(normalized));
      return matchesCategory && matchesQuery;
    });
  }, [category, items, query]);

  const toggleSaved = async (id: number) => {
    if (!user) {
      setShowLogin(true);
      return;
    }
    const isSaved = saved.includes(id);
    setSaved((current) => isSaved ? current.filter((itemId) => itemId !== id) : [...current, id]);
    await sanctumFetch(`/api/items/${id}/save`, { method: isSaved ? "DELETE" : "POST" });
  };

  const updateItemStatus = async (item: Item, checkbox: HTMLInputElement) => {
    const newStatus = item.kind === "lost" ? "Founded" : "Returned";

    if (!window.confirm(`Are you sure you want to mark this item as ${newStatus}?`)) {
      checkbox.checked = false;
      return;
    }

    try {
      const response = await sanctumFetch(`/api/items/${item.id}/status`, {
        method: "PATCH",
      });
      if (!response.ok) throw new Error("Status update failed.");

      const result = await response.json();
      setItems((current) => current.map((entry) =>
        entry.id === item.id
          ? { ...entry, status: result.status, can_update_status: false }
          : entry
      ));
    } catch {
      checkbox.checked = false;
      window.alert("Unable to update this item. Please try again.");
    }
  };
  const handleReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reporting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const kind = String(data.get("kind") ?? "found");
    const matchPayload = {
      title: String(data.get("title") ?? ""),
      category: String(data.get("category") ?? ""),
      description: String(data.get("description") ?? ""),
      location: String(data.get("location") ?? ""),
    };

    setReporting(true);
    setReportError("");

    try {
      const response = await sanctumFetch("/api/items", {
        method: "POST",
        body: data,
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const validationErrors = payload.errors
          ? Object.values(payload.errors).flat().join(" ")
          : "";
        throw new Error(validationErrors || payload.message || "Unable to submit your report. Please try again.");
      }

      setItems((current) => [{
        id: payload.item.id,
        name: payload.item.title,
        category: payload.item.category,
        location: payload.item.location,
        date: payload.item.created_at ? new Date(payload.item.created_at).toLocaleDateString() : "Just now",
        age: "Just now",
        kind: kind as "found" | "lost",
        status: kind === "lost" ? "Lost" : "Recently found",
        image: payload.item.image ?? null,
        can_update_status: true,
        description: payload.item.description,
        tone: payload.item.tone ?? "blue",
        icon: payload.item.icon ?? "◌",
      }, ...current]);

      setMatchSuggestions([]);
      setSubmitted(true);
      setSelectedPhoto(null);

      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }

      if (kind === "lost") {
        try {
          const matchesResponse = await sanctumFetch("/api/items/matches", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(matchPayload),
          });
          if (matchesResponse.ok) {
            const matchesPayload = await matchesResponse.json();
            setMatchSuggestions(Array.isArray(matchesPayload.data) ? matchesPayload.data : []);
          }
        } catch {
          setMatchSuggestions([]);
        }
      }
    } catch (error) {
      setReportError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setReporting(false);
    }
  };

  const openReport = () => user ? setShowReport(true) : setShowLogin(true);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    try {
      const response = await sanctumFetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error("Those credentials do not match our records.");
      const data = await response.json();
      if (!data.token) throw new Error("Authentication token missing.");
      localStorage.setItem("lostandfound_token", data.token);
      setUser(data.user?.name ?? email.split("@")[0]);
      setShowLogin(false);
    } catch {
      setLoginError("We couldn't sign you in. Check your email and password, then try again.");
    } finally {
      setLoggingIn(false);
    }
  };


  const handleSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSigningUp(true);
    setSignupError("");

    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "");
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const passwordConfirmation = String(form.get("password_confirmation") ?? "");

    if (password !== passwordConfirmation) {
      setSignupError("Passwords do not match.");
      setSigningUp(false);
      return;
    }

    try {
      const response = await sanctumFetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        const errors = data.errors ? Object.values(data.errors).flat().join(" ") : "";
        throw new Error(errors || data.message || "Registration failed.");
      }

      if (!data.token) throw new Error("Authentication token missing.");
      localStorage.setItem("lostandfound_token", data.token);
      setUser(data.user?.name ?? name);
      setShowSignup(false);
    } catch (error) {
      setSignupError(error instanceof Error ? error.message : "We couldn't create your account. Please try again.");
    } finally {
      setSigningUp(false);
    }
  };


  const handleLogout = async () => {
    setLogoutError("");
    try {
      const response = await sanctumFetch("/api/logout", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Logout request failed.");
      }

      localStorage.removeItem("lostandfound_token");
      setUser(null);
      setShowLogin(false);
      setShowSignup(false);
    } catch {
      setLogoutError("We couldn't sign you out. Please try again.");
    }
  };

  return (
    <main>
      <div className="notice"><span>Campus-wide service</span><span>Lost something? Start here. <a href="#browse">Browse found items <Arrow /></a></span></div>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Campus Lost and Found home"><Mark /><span>campus<br /><strong>lost & found</strong></span></a>
        <nav className="desktop-nav" aria-label="Main navigation"><a href="#browse">Browse items</a><a href="#how-it-works">How it works</a><a href="#faq">FAQ</a></nav>
        <div className="header-actions"><button className="saved-link" onClick={() => setQuery("saved")}><span className="saved-dot">{saved.length}</span> Saved items</button>{user ? <><span className="user-pill">Hi, {user}</span><button className="sign-in-link" onClick={handleLogout}>Log out</button>{logoutError && <span className="form-error">{logoutError}</span>}</> : <><button className="sign-in-link" onClick={() => setShowLogin(true)}>Sign in</button><button className="sign-in-link" onClick={() => setShowSignup(true)}>Sign up</button></>}<button className="button button-dark button-small" onClick={openReport}>Report an item <Arrow /></button></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line" /> UCLALF · EST. 2024</p><h1>Your missing item<br /><em>might be here.</em></h1><p className="hero-lede">A simple way to search, share, and reunite with things lost around campus.</p><div className="hero-actions"><a className="button button-primary" href="#browse">Browse found items <Arrow /></a><button className="text-button" onClick={openReport}>I found something <Arrow /></button></div></div>
        <div className="hero-art" aria-hidden="true"><div className="art-label">FOUND / 06.24</div><div className="art-circle"><span className="circle-inner" /></div><div className="art-note"><strong>Maybe it&apos;s<br />closer than<br />you think.</strong><span>↘</span></div><div className="art-sticker">KEEP<br />LOOKING</div></div>
      </section>

      <section className="stats-strip"><div><strong>146</strong><span>items reunited</span></div><div><strong>24h</strong><span>average response</span></div><div><strong>90 days</strong><span>items held securely</span></div><p>Managed by the campus community<br />with care and a little persistence.</p></section>

      <section className="browse-section" id="browse"><div className="section-heading"><div><p className="eyebrow"><span className="eyebrow-line" /> LIVE BOARD</p><h2>Recently found</h2></div><p className="section-intro">Search the board before you retrace your steps. New finds are added every day.</p></div>
        <div className="search-row"><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by item, place, or keyword" aria-label="Search found items" />{query && <button onClick={() => setQuery("")} aria-label="Clear search">×</button>}</label><div className="results-count"><strong>{filteredItems.length.toString().padStart(2, "0")}</strong> items on the board</div></div>
        <div className="filter-row" role="tablist" aria-label="Filter by category">{categories.map((itemCategory) => <button key={itemCategory} className={category === itemCategory ? "filter active" : "filter"} onClick={() => setCategory(itemCategory)}>{itemCategory}</button>)}</div>
        {loadingItems ? <div className="empty-state"><span>⌁</span><h3>Loading the live board…</h3><p>Checking the campus database for recent reports.</p></div> : filteredItems.length > 0 ? <div className="item-grid">{filteredItems.map((item) => <article className="item-card clickable-item" key={item.id} onClick={() => setSelectedItem(item)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setSelectedItem(item); } }} role="button" tabIndex={0} aria-label={`View details for ${item.name}`}><div className={`item-visual ${item.tone}`}>{item.image ? <img className="item-photo" src={item.image} alt={item.name} /> : <span>{item.icon}</span>}<button className={saved.includes(item.id) ? "save-button saved" : "save-button"} onClick={(event) => { event.stopPropagation(); void toggleSaved(item.id); }} aria-label={saved.includes(item.id) ? `Remove ${item.name} from saved items` : `Save ${item.name}`} aria-pressed={saved.includes(item.id)}>{saved.includes(item.id) ? "♥" : "♡"}</button><span className="visual-label">{item.category}</span></div><div className="item-content"><div className="item-topline"><span className="status"><i /> {item.status}</span><span>{item.age}</span></div><h3>{item.name}</h3><p>{item.description}</p><div className="item-meta"><span>⌖ {item.location}</span><span>{item.date}</span></div>{item.can_update_status && <label className="status-check" onClick={(event) => event.stopPropagation()}><input type="checkbox" onChange={(event) => { if (event.currentTarget.checked) void updateItemStatus(item, event.currentTarget); }} /> Mark as {item.kind === "lost" ? "Founded" : "Returned"}</label>}</div></article>)}</div> : <div className="empty-state"><span>⌕</span><h3>No items match that search.</h3><p>Try a different keyword or clear the category filter.</p><button className="text-button" onClick={() => { setQuery(""); setCategory("All items"); }}>Clear all filters <Arrow /></button></div>}
        <div className="board-footer"><span>Showing {filteredItems.length} of {items.length} found items</span><button className="text-button">View all items <Arrow /></button></div>
      </section>

      <section className="how-section" id="how-it-works"><div className="how-heading"><p className="eyebrow"><span className="eyebrow-line" /> GOOD TO KNOW</p><h2>Small steps.<br /><em>Big relief.</em></h2></div><div className="steps"><div className="step"><span>01</span><h3>Search the board</h3><p>Start with what you know: the item, the place, or the day it went missing.</p></div><div className="step"><span>02</span><h3>Spot your item</h3><p>Check the details and save a match so you can come back to it anytime.</p></div><div className="step"><span>03</span><h3>Reach out</h3><p>Tell us a little more and our team will help verify and arrange a safe pickup.</p></div></div></section>

      <section className="notice-section" id="faq"><div className="notice-icon">!</div><div><p className="eyebrow">OFFICIAL NOTICE</p><h2>Search first. File a report when you need to.</h2><p>Campus Lost & Found is a search mechanism for property that has been turned in. It is not an official police report. Items are held for up to 90 days, after which unclaimed property may be donated, auctioned, or discarded.</p></div><button className="button button-light" onClick={openReport}>Report an item <Arrow /></button></section>

      <footer><a className="brand footer-brand" href="#top"><Mark /><span>campus<br /><strong>lost & found</strong></span></a><p>Made for the things that matter.<br />© 2024 Campus Lost & Found</p><div className="footer-links"><a href="#how-it-works">How it works</a><a href="#faq">Privacy & safety</a><a href="mailto:lostandfound@example.edu">Contact</a></div></footer>

      {selectedItem && <div className="modal-backdrop item-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedItem(null); }}><div className="modal item-detail-modal" role="dialog" aria-modal="true" aria-labelledby="item-detail-title"><button className="modal-close" onClick={() => setSelectedItem(null)} aria-label="Close item details">×</button><p className="eyebrow">ITEM DETAILS</p><div className={`item-detail-visual ${selectedItem.tone}`}>{selectedItem.image ? <button type="button" className="zoom-image-trigger" onClick={() => { setZoomedImage(selectedItem.image!); setImageZoom(1); }} aria-label="Zoom in on item photo"><img src={selectedItem.image} alt={selectedItem.name} /><span>⌕ Click to enlarge</span></button> : <span>{selectedItem.icon}</span>}</div><div className="item-detail-info"><div className="item-detail-tags"><span>{selectedItem.category}</span><span>{selectedItem.status}</span></div><h2 id="item-detail-title">{selectedItem.name}</h2><p className="item-detail-description">{selectedItem.description}</p><div className="item-detail-meta"><div><small>LOCATION</small><strong>⌖ {selectedItem.location}</strong></div><div><small>DATE REPORTED</small><strong>{selectedItem.date}</strong></div><div><small>LISTED</small><strong>{selectedItem.age}</strong></div></div><button className="button button-primary item-detail-close" onClick={() => setSelectedItem(null)}>Close details</button></div></div></div>}

      {zoomedImage && <div className="photo-zoom-backdrop" role="dialog" aria-modal="true" aria-label="Enlarged item photo" onMouseDown={(event) => { if (event.target === event.currentTarget) setZoomedImage(null); }}>
        <button className="photo-zoom-close" onClick={() => setZoomedImage(null)} aria-label="Close photo viewer">×</button>
        <div className="photo-zoom-stage"><img src={zoomedImage} alt="Enlarged item" style={{ transform: `scale(${imageZoom})` }} /></div>
        <div className="photo-zoom-controls">
          <button onClick={() => setImageZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))} disabled={imageZoom <= 1} aria-label="Zoom out">−</button>
          <span>{Math.round(imageZoom * 100)}%</span>
          <button onClick={() => setImageZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} disabled={imageZoom >= 3} aria-label="Zoom in">+</button>
          <button onClick={() => setImageZoom(1)}>Reset</button>
        </div>
      </div>}

      {showLogin && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowLogin(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="login-title"><button className="modal-close" onClick={() => setShowLogin(false)} aria-label="Close login form">×</button><p className="eyebrow">WELCOME BACK</p><h2 id="login-title">Sign in</h2><p className="modal-lede">Sign in to save items, report finds, and keep track of your requests.</p><form onSubmit={handleLogin}><label>Email address<input name="email" type="email" required placeholder="you@campus.edu" /></label><label>Password<input name="password" type="password" required placeholder="Enter your password" /></label>{loginError && <p className="form-error">{loginError}</p>}<button className="button button-primary form-submit" type="submit" disabled={loggingIn}>{loggingIn ? "Signing in…" : <>Sign in <Arrow /></>}</button></form><p className="modal-footnote">New here? <button type="button" className="sign-in-link" onClick={() => { setShowLogin(false); setShowSignup(true); }}>Create an account</button></p></div></div>}

      {showSignup && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowSignup(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="signup-title"><button className="modal-close" onClick={() => setShowSignup(false)} aria-label="Close registration form">×</button><p className="eyebrow">CREATE YOUR ACCOUNT</p><h2 id="signup-title">Join the community</h2><p className="modal-lede">Create an account to report items, save listings, and help reunite belongings with their owners.</p><form onSubmit={handleSignup}><label>Full name<input name="name" type="text" required maxLength={120} placeholder="Your full name" /></label><label>Email address<input name="email" type="email" required placeholder="you@campus.edu" /></label><label>Password<input name="password" type="password" required minLength={8} placeholder="At least 8 characters" /></label><label>Confirm password<input name="password_confirmation" type="password" required minLength={8} placeholder="Enter your password again" /></label>{signupError && <p className="form-error">{signupError}</p>}<button className="button button-primary form-submit" type="submit" disabled={signingUp}>{signingUp ? "Creating account…" : <>Create account <Arrow /></>}</button></form><p className="modal-footnote">Already have an account? <button type="button" className="sign-in-link" onClick={() => { setShowSignup(false); setShowLogin(true); }}>Sign in</button></p></div></div>}

      {showReport && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowReport(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><button className="modal-close" onClick={() => setShowReport(false)} aria-label="Close report form">×</button>{submitted ? <div className="success-state"><div className="success-mark">✓</div><p className="eyebrow">THANK YOU</p><h2>Your report is in.</h2><p>We&apos;ll review the details and add your item to the board when it&apos;s ready.</p>{matchSuggestions.length > 0 && <div className="match-panel"><p className="eyebrow">SMART MATCH SUGGESTIONS</p><p className="match-intro">These found items share details with your lost-item report. Please verify ownership with campus staff.</p>{matchSuggestions.map((match) => <article className="match-card" key={match.item.id}><div className={`match-icon ${match.item.tone}`}>{match.item.icon}</div><div><strong>{match.item.name}</strong><span>{match.score}% match · {match.item.location}</span><small>{match.reasons.join(" · ")}</small></div></article>)}</div>}{matchSuggestions.length === 0 && <p className="match-empty">No close matches yet. We&apos;ll keep the report on the board for future review.</p>}<button className="button button-primary" onClick={() => { setSubmitted(false); setShowReport(false); setMatchSuggestions([]); }}>Back to the board <Arrow /></button></div> : <><p className="eyebrow">HELP IT FIND A HOME</p><h2 id="report-title">Report an item</h2><p className="modal-lede">Found something around campus? Give us the details and we&apos;ll take it from there.</p><form onSubmit={handleReport}><label>What did you find?<input name="title" required placeholder="Item name" /></label><label>Item type<select name="kind" required defaultValue="found"><option value="found">I found something</option><option value="lost">I lost something</option></select></label><label>Category<select name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.slice(1).map((itemCategory) => <option key={itemCategory}>{itemCategory}</option>)}</select></label><label>Tell us about it<textarea name="description" required placeholder="Color, brand, distinctive details…" rows={4} /></label><label>Where did you find it?<input name="location" required placeholder="Building, room, or landmark" /></label><label>Upload a photo (optional)<input ref={photoInputRef} name="image" type="file" accept="image/*" capture="environment" onChange={(event) => { setSelectedPhoto(event.target.files?.[0] ?? null); setReportError(""); }} /></label>{selectedPhoto && <div className="selected-photo"><span>{selectedPhoto.name}</span><button type="button" className="sign-in-link" onClick={() => { if (photoInputRef.current) photoInputRef.current.value = ""; setSelectedPhoto(null); }}>Remove photo</button></div>}{reportError && <p className="form-error" role="alert">{reportError}</p>}<button className="button button-primary form-submit" type="submit" disabled={reporting}>{reporting ? "Submitting…" : <>Submit report <Arrow /></>}</button></form></>}</div></div>}
    </main>
  );
}
