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
  status: "Pending" | "Lost" | "Found" | "Founded" | "Returned";
  is_anonymous?: boolean;
  reporter?: { id: number; name: string; avatar: string | null } | null;
  image?: string | null;
  can_update_status?: boolean;
  can_delete?: boolean;
  description: string;
  tone: string;
  icon: string;
  saved?: boolean;
};

type Profile = {
  id: number;
  name: string;
  bio: string | null;
  avatar: string | null;
  joined_at?: string;
};

type ItemComment = {
  id: number;
  body: string;
  created_at: string;
  user: {
    id: number;
    name: string;
    bio: string | null;
    avatar: string | null;
  };
  replies?: ItemComment[];
};

type Conversation = {
  id: number;
  user: {
    id: number;
    name: string;
    avatar: string | null;
  };
  last_message: {
    body: string;
    created_at: string;
    sender_id: number;
  } | null;
  unread_count: number;
};

type PrivateMessage = {
  id: number;
  body: string;
  sender_id: number;
  read_at: string | null;
  created_at: string;
};

type MatchSuggestion = {
  item: Pick<Item, "id" | "name" | "category" | "location" | "description" | "tone" | "icon">;
  score: number;
  reasons: string[];
};

const fallbackItems: Item[] = [
  { id: 1, name: "Silver MacBook charger", category: "Electronics", location: "Powell Library · 2nd floor", date: "Today, 9:42 AM", age: "12 min ago", status: "Pending", description: "USB-C power adapter with a small blue sticker on the side.", tone: "blue", icon: "⌁" },
  { id: 2, name: "Black canvas tote bag", category: "Bags", location: "Kerckhoff Coffee House", date: "Today, 8:10 AM", age: "2 hrs ago", status: "Pending", description: "Has a yellow paperback, a water bottle, and a set of keys inside.", tone: "gold", icon: "▱" },
  { id: 3, name: "Gold hoop earring", category: "Jewelry", location: "Royce Hall · North steps", date: "Yesterday, 4:26 PM", age: "18 hrs ago", status: "Pending", description: "Single small hoop with a tiny textured detail around the edge.", tone: "rose", icon: "◌" },
  { id: 4, name: "Blue Hydro Flask", category: "Drinkware", location: "John Wooden Center", date: "Yesterday, 1:03 PM", age: "1 day ago", status: "Pending", description: "24 oz bottle with a white mountain decal and a few scuffs.", tone: "mint", icon: "◒" },
  { id: 5, name: "Student ID card", category: "Cards & IDs", location: "Sunset Village", date: "Mon, 11:18 AM", age: "2 days ago", status: "Pending", description: "Name is visible. The card is being held securely at the front desk.", tone: "ink", icon: "▣" },
  { id: 6, name: "Green knit scarf", category: "Clothing", location: "Bunche Hall · Room 315", date: "Sun, 3:51 PM", age: "3 days ago", status: "Pending", description: "Forest green scarf with a soft ribbed texture and fringe ends.", tone: "green", icon: "≋" },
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
  const [reportKind, setReportKind] = useState<"found" | "lost">("found");
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const browseInputRef = useRef<HTMLInputElement>(null);
  const [matchSuggestions, setMatchSuggestions] = useState<MatchSuggestion[]>([]);
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signingUp, setSigningUp] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [currentProfile, setCurrentProfile] = useState<Profile | null>(null);
  const [comments, setComments] = useState<ItemComment[]>([]);
  const [commentsLocked, setCommentsLocked] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyTargetId, setReplyTargetId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [privateMessages, setPrivateMessages] = useState<PrivateMessage[]>([]);
  const [messageDraft, setMessageDraft] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [messageSending, setMessageSending] = useState(false);
  const [chatError, setChatError] = useState('');

  const [showEditProfile, setShowEditProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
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
          sanctumFetch("/api/items"),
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
          if (payload.user) setCurrentProfile(payload.user);
        }
      } finally {
        setLoadingItems(false);
      }
    };
    void loadSessionAndItems();
  }, []);

  useEffect(() => {
    if (!selectedItem) {
      setComments([]);
      setCommentsLocked(false);
      setCommentText("");
      setReplyTargetId(null);
      setReplyText("");
      setCommentError("");
      return;
    }

    let active = true;
    setCommentsLoading(true);
    setCommentError("");

    fetch(`${API_URL}/api/items/${selectedItem.id}/comments`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load comments.");
        return response.json();
      })
      .then((payload) => {
        if (!active) return;
        setComments(Array.isArray(payload.data) ? payload.data : []);
        setCommentsLocked(Boolean(payload.comments_locked));
      })
      .catch(() => {
        if (active) setCommentError("Comments could not be loaded. Please try again.");
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });

    return () => { active = false; };
  }, [selectedItem]);

  const loadConversations = async () => {
    try {
      const response = await sanctumFetch("/api/conversations");
      if (!response.ok) throw new Error("Unable to load conversations.");
      const payload = await response.json();
      setConversations(Array.isArray(payload.data) ? payload.data : []);
    } catch {
      setChatError("Unable to load your conversations. Please try again.");
    }
  };

  const openConversation = async (conversation: Conversation) => {
    setActiveConversation(conversation);
    setPrivateMessages([]);
    setMessageDraft("");
    setChatError("");
    setChatLoading(true);

    try {
      const response = await sanctumFetch(
        `/api/conversations/${conversation.id}/messages`
      );
      if (!response.ok) throw new Error("Unable to load messages.");
      const payload = await response.json();
      setPrivateMessages(Array.isArray(payload.data) ? payload.data : []);
      await loadConversations();
    } catch {
      setChatError("Unable to load this conversation.");
    } finally {
      setChatLoading(false);
    }
  };

  const startPrivateChat = async () => {
    if (!selectedProfile) return;

    if (!currentProfile) {
      setShowProfile(false);
      setShowLogin(true);
      return;
    }

    if (selectedProfile.id === currentProfile.id) return;

    setChatError("");
    setChatLoading(true);

    try {
      const response = await sanctumFetch(
        `/api/users/${selectedProfile.id}/conversations`,
        { method: "POST" }
      );

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.message || "Unable to start conversation.");
      }

      const conversation: Conversation = payload.conversation;
      setActiveConversation(conversation);
      setPrivateMessages([]);
      setMessageDraft("");
      setShowProfile(false);
      setShowMessages(true);

      const messagesResponse = await sanctumFetch(
        `/api/conversations/${conversation.id}/messages`
      );

      if (!messagesResponse.ok) throw new Error("Unable to load messages.");

      const messagesPayload = await messagesResponse.json();
      setPrivateMessages(Array.isArray(messagesPayload.data) ? messagesPayload.data : []);
      await loadConversations();
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Unable to start conversation.");
    } finally {
      setChatLoading(false);
    }
  };

  const sendPrivateMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!activeConversation || !messageDraft.trim() || messageSending) return;

    const body = messageDraft.trim();
    setMessageSending(true);
    setChatError("");

    try {
      const response = await sanctumFetch(
        `/api/conversations/${activeConversation.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body }),
        }
      );

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.message || "Unable to send message.");
      }

      setPrivateMessages((previous) => [...previous, payload.message]);
      setMessageDraft("");
      await loadConversations();
    } catch (error) {
      setChatError(error instanceof Error ? error.message : "Unable to send message.");
    } finally {
      setMessageSending(false);
    }
  };

  const openPublicProfile = async (id: number) => {
    try {
      const response = await fetch(`${API_URL}/api/users/${id}/profile`);
      if (!response.ok) throw new Error("Profile unavailable.");
      const payload = await response.json();
      setSelectedProfile(payload.user);
      setShowProfile(true);
    } catch {
      window.alert("Unable to load this user's profile.");
    }
  };

  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedItem || !commentText.trim() || commentSubmitting || commentsLocked) return;

    if (!user) {
      setShowLogin(true);
      return;
    }

    setCommentSubmitting(true);
    setCommentError("");

    try {
      const response = await sanctumFetch(`/api/items/${selectedItem.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentText.trim() }),
      });
      const payload = await response.json().catch(() => ({}));

      if (response.status === 409) {
        setCommentsLocked(true);
        throw new Error(payload.message || "Comments are locked for this item.");
      }
      if (!response.ok) {
        const errors = payload.errors ? Object.values(payload.errors).flat().join(" ") : "";
        throw new Error(errors || payload.message || "Unable to post your comment.");
      }

      setComments((current) => [...current, payload.comment]);
      setCommentText("");
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : "Unable to post your comment.");
    } finally {
      setCommentSubmitting(false);
    }
  };

  const submitReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedItem || replyTargetId === null || !replyText.trim() || replySubmitting || commentsLocked) return;

    if (!user) {
      setShowLogin(true);
      return;
    }

    setReplySubmitting(true);
    setCommentError("");

    try {
      const response = await sanctumFetch(`/api/items/${selectedItem.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: replyText.trim(),
          parent_comment_id: replyTargetId,
        }),
      });

      const payload = await response.json().catch(() => ({}));

      if (response.status === 409) {
        setCommentsLocked(true);
        throw new Error(payload.message || "Comments are locked for this item.");
      }

      if (!response.ok) {
        const errors = payload.errors ? Object.values(payload.errors).flat().join(" ") : "";
        throw new Error(errors || payload.message || "Unable to post your reply.");
      }

      setComments((current) => current.map((comment) =>
        comment.id === replyTargetId
          ? { ...comment, replies: [...(comment.replies ?? []), payload.comment] }
          : comment
      ));

      setReplyText("");
      setReplyTargetId(null);
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : "Unable to post your reply.");
    } finally {
      setReplySubmitting(false);
    }
  };

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (profileSaving) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    data.append("_method", "PATCH");
    setProfileSaving(true);
    setProfileError("");

    try {
      const response = await sanctumFetch("/api/profile", {
        method: "POST",
        body: data,
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errors = payload.errors ? Object.values(payload.errors).flat().join(" ") : "";
        throw new Error(errors || payload.message || "Unable to update your profile.");
      }

      setCurrentProfile(payload.user);
      setUser(payload.user.name);
      setShowEditProfile(false);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      setProfileSaving(false);
    }
  };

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
      setSelectedItem((current) => current?.id === item.id
        ? { ...current, status: result.status, can_update_status: false }
        : current);
      if (selectedItem?.id === item.id) {
        setCommentsLocked(true);
        setReplyTargetId(null);
        setReplyText("");
        setCommentText("");
      }
    } catch {
      checkbox.checked = false;
      window.alert("Unable to update this item. Please try again.");
    }
  };
  const deleteItem = async (item: Item) => {
    if (!item.can_delete) return;
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;

    try {
      const response = await sanctumFetch(`/api/items/${item.id}`, {
        method: "DELETE",
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload.message || "Unable to delete this item.");
      }

      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setSaved((current) => current.filter((id) => id !== item.id));
      setSelectedItem(null);
      setComments([]);
      setCommentsLocked(false);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Unable to delete this item.");
    }
  };

  const handleReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (reporting) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    data.delete("image");
    if (selectedPhoto) data.append("image", selectedPhoto);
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
        status: kind === "lost" ? "Lost" : "Found",
        is_anonymous: Boolean(payload.item.is_anonymous),
        reporter: payload.item.reporter ?? null,
        image: payload.item.image ?? null,
        can_update_status: true,
        can_delete: true,
        description: payload.item.description,
        tone: payload.item.tone ?? "blue",
        icon: payload.item.icon ?? "◌",
      }, ...current]);

      setMatchSuggestions([]);
      setSubmitted(true);
      setSelectedPhoto(null);

      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (browseInputRef.current) browseInputRef.current.value = "";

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

  const openReport = () => {
    if (!user) {
      setShowLogin(true);
      return;
    }

    setReportKind("found");
    setReportError("");
    setSelectedPhoto(null);
    setSubmitted(false);
    setMatchSuggestions([]);
    setShowReport(true);
  };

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
      setCurrentProfile(data.user ? {
        id: data.user.id,
        name: data.user.name,
        bio: data.user.bio ?? null,
        avatar: data.user.avatar ?? null,
      } : null);
      const itemsResponse = await sanctumFetch("/api/items");
      if (itemsResponse.ok) {
        const itemsPayload = await itemsResponse.json();
        if (Array.isArray(itemsPayload.data)) {
          setItems(itemsPayload.data);
          setSaved(itemsPayload.data.filter((item: Item) => item.saved).map((item: Item) => item.id));
        }
      }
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
      setCurrentProfile(data.user ? {
        id: data.user.id,
        name: data.user.name,
        bio: data.user.bio ?? null,
        avatar: data.user.avatar ?? null,
      } : null);
      const itemsResponse = await sanctumFetch("/api/items");
      if (itemsResponse.ok) {
        const itemsPayload = await itemsResponse.json();
        if (Array.isArray(itemsPayload.data)) {
          setItems(itemsPayload.data);
          setSaved(itemsPayload.data.filter((item: Item) => item.saved).map((item: Item) => item.id));
        }
      }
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
      setCurrentProfile(null);
      setShowProfile(false);
      setShowEditProfile(false);
      setShowLogin(false);
      setShowSignup(false);

      const itemsResponse = await sanctumFetch("/api/items");
      if (itemsResponse.ok) {
        const itemsPayload = await itemsResponse.json();
        if (Array.isArray(itemsPayload.data)) {
          setItems(itemsPayload.data);
          setSaved(itemsPayload.data.filter((item: Item) => item.saved).map((item: Item) => item.id));
        }
      }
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
        <div className="header-actions">{user && <button className="messages-link" onClick={() => { setShowMessages(true); setActiveConversation(null); setChatError(""); void loadConversations(); }}>Messages</button>}<button className="saved-link" onClick={() => setQuery("saved")}><span className="saved-dot">{saved.length}</span> Saved items</button>{user ? <><button className="user-pill profile-trigger" onClick={() => setShowEditProfile(true)}>{currentProfile?.avatar ? <img src={currentProfile.avatar} alt="" /> : <span className="profile-initial">{(user || "U").charAt(0).toUpperCase()}</span>} Hi, {user} <span>✎</span></button><button className="sign-in-link" onClick={handleLogout}>Log out</button>{logoutError && <span className="form-error">{logoutError}</span>}</> : <><button className="sign-in-link" onClick={() => setShowLogin(true)}>Sign in</button><button className="sign-in-link" onClick={() => setShowSignup(true)}>Sign up</button></>}<button className="button button-dark button-small" onClick={openReport}>Report an item <Arrow /></button></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy"><p className="eyebrow"><span className="eyebrow-line" /> UCLALF · EST. 2024</p><h1>Your missing item<br /><em>might be here.</em></h1><p className="hero-lede">A simple way to search, share, and reunite with things lost around campus.</p><div className="hero-actions"><a className="button button-primary" href="#browse">Browse found items <Arrow /></a><button className="text-button" onClick={openReport}>I found something <Arrow /></button></div></div>
        <div className="hero-art" aria-hidden="true"><div className="art-label">FOUND / 06.24</div><div className="art-circle"><span className="circle-inner" /></div><div className="art-note"><strong>Maybe it&apos;s<br />closer than<br />you think.</strong><span>↘</span></div><div className="art-sticker">KEEP<br />LOOKING</div></div>
      </section>

      <section className="stats-strip"><div><strong>146</strong><span>items reunited</span></div><div><strong>24h</strong><span>average response</span></div><div><strong>90 days</strong><span>items held securely</span></div><p>Managed by the campus community<br />with care and a little persistence.</p></section>

      <section className="browse-section" id="browse"><div className="section-heading"><div><p className="eyebrow"><span className="eyebrow-line" /> LIVE BOARD</p><h2>Recently found</h2></div><p className="section-intro">Search the board before you retrace your steps. New finds are added every day.</p></div>
        <div className="search-row"><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by item, place, or keyword" aria-label="Search found items" />{query && <button onClick={() => setQuery("")} aria-label="Clear search">×</button>}</label><div className="results-count"><strong>{filteredItems.length.toString().padStart(2, "0")}</strong> items on the board</div></div>
        <div className="filter-row" role="tablist" aria-label="Filter by category">{categories.map((itemCategory) => <button key={itemCategory} className={category === itemCategory ? "filter active" : "filter"} onClick={() => setCategory(itemCategory)}>{itemCategory}</button>)}</div>
        {loadingItems ? <div className="empty-state"><span>⌁</span><h3>Loading the live board…</h3><p>Checking the campus database for recent reports.</p></div> : filteredItems.length > 0 ? <div className="item-grid">{filteredItems.map((item) => <article className="item-card clickable-item" key={item.id} onClick={() => setSelectedItem(item)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setSelectedItem(item); } }} role="button" tabIndex={0} aria-label={`View details for ${item.name}`}><div className={`item-visual ${item.tone}`}>{item.image ? <img className="item-photo" src={item.image} alt={item.name} /> : <span>{item.icon}</span>}<button className={saved.includes(item.id) ? "save-button saved" : "save-button"} onClick={(event) => { event.stopPropagation(); void toggleSaved(item.id); }} aria-label={saved.includes(item.id) ? `Remove ${item.name} from saved items` : `Save ${item.name}`} aria-pressed={saved.includes(item.id)}>{saved.includes(item.id) ? "♥" : "♡"}</button><span className="visual-label">{item.category}</span></div><div className="item-content"><div className="item-topline"><span className="status"><i /> {item.status}</span><span>{item.age}</span></div><h3>{item.name}</h3>{item.is_anonymous ? <span className="anonymous-label">Anonymous post</span> : item.reporter && <button type="button" className="item-reporter" onClick={(event) => { event.stopPropagation(); void openPublicProfile(item.reporter!.id); }}>{item.reporter.avatar ? <img src={item.reporter.avatar} alt="" /> : <span className="profile-initial">{item.reporter.name.charAt(0).toUpperCase()}</span>}<span>Posted by <strong>{item.reporter.name}</strong></span></button>}<p>{item.description}</p><div className="item-meta"><span>⌖ {item.location}</span><span>{item.date}</span></div>{item.can_update_status && <label className="status-check" onClick={(event) => event.stopPropagation()}><input type="checkbox" onChange={(event) => { if (event.currentTarget.checked) void updateItemStatus(item, event.currentTarget); }} /> Mark as {item.kind === "lost" ? "Founded" : "Returned"}</label>}</div></article>)}</div> : <div className="empty-state"><span>⌕</span><h3>No items match that search.</h3><p>Try a different keyword or clear the category filter.</p><button className="text-button" onClick={() => { setQuery(""); setCategory("All items"); }}>Clear all filters <Arrow /></button></div>}
        <div className="board-footer"><span>Showing {filteredItems.length} of {items.length} found items</span><button className="text-button">View all items <Arrow /></button></div>
      </section>

      <section className="how-section" id="how-it-works"><div className="how-heading"><p className="eyebrow"><span className="eyebrow-line" /> GOOD TO KNOW</p><h2>Small steps.<br /><em>Big relief.</em></h2></div><div className="steps"><div className="step"><span>01</span><h3>Search the board</h3><p>Start with what you know: the item, the place, or the day it went missing.</p></div><div className="step"><span>02</span><h3>Spot your item</h3><p>Check the details and save a match so you can come back to it anytime.</p></div><div className="step"><span>03</span><h3>Reach out</h3><p>Tell us a little more and our team will help verify and arrange a safe pickup.</p></div></div></section>

      <section className="notice-section" id="faq"><div className="notice-icon">!</div><div><p className="eyebrow">OFFICIAL NOTICE</p><h2>Search first. File a report when you need to.</h2><p>Campus Lost & Found is a search mechanism for property that has been turned in. It is not an official police report. Items are held for up to 90 days, after which unclaimed property may be donated, auctioned, or discarded.</p></div><button className="button button-light" onClick={openReport}>Report an item <Arrow /></button></section>

      <footer><a className="brand footer-brand" href="#top"><Mark /><span>campus<br /><strong>lost & found</strong></span></a><p>Made for the things that matter.<br />© 2024 Campus Lost & Found</p><div className="footer-links"><a href="#how-it-works">How it works</a><a href="#faq">Privacy & safety</a><a href="mailto:lostandfound@example.edu">Contact</a></div></footer>

      {selectedItem && <div className="modal-backdrop item-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedItem(null); }}><div className="modal item-detail-modal" role="dialog" aria-modal="true" aria-labelledby="item-detail-title"><button className="modal-close" onClick={() => setSelectedItem(null)} aria-label="Close item details">×</button><p className="eyebrow">ITEM DETAILS</p><div className={`item-detail-visual ${selectedItem.tone}`}>{selectedItem.image ? <button type="button" className="zoom-image-trigger" onClick={() => { setZoomedImage(selectedItem.image!); setImageZoom(1); }} aria-label="Zoom in on item photo"><img src={selectedItem.image} alt={selectedItem.name} /><span>⌕ Click to enlarge</span></button> : <span>{selectedItem.icon}</span>}</div><div className="item-detail-info"><div className="item-detail-tags">
  <span>{selectedItem.category}</span>
  <span>{selectedItem.status}</span>
  {selectedItem.can_delete && <button className="button item-delete-button" onClick={() => void deleteItem(selectedItem)}>Delete my item</button>}
</div><h2 id="item-detail-title">{selectedItem.name}</h2>{selectedItem.is_anonymous ? <span className="anonymous-label">Anonymous post</span> : selectedItem.reporter && <button type="button" className="item-reporter" onClick={() => void openPublicProfile(selectedItem.reporter!.id)}>{selectedItem.reporter.avatar ? <img src={selectedItem.reporter.avatar} alt="" /> : <span className="profile-initial">{selectedItem.reporter.name.charAt(0).toUpperCase()}</span>}<span>Posted by <strong>{selectedItem.reporter.name}</strong></span></button>}<p className="item-detail-description">{selectedItem.description}</p><div className="item-detail-meta"><div><small>LOCATION</small><strong>⌖ {selectedItem.location}</strong></div><div><small>DATE REPORTED</small><strong>{selectedItem.date}</strong></div></div><section className="comment-section">
    <div className="comment-heading">
      <div><p className="eyebrow">COMMUNITY DISCUSSION</p><h3>Comments <span>{comments.reduce((total, comment) => total + 1 + (comment.replies?.length ?? 0), 0)}</span></h3></div>
      {commentsLocked && <span className="comment-lock-label">🔒 Locked</span>}
    </div>
    {commentsLoading ? <p className="comment-muted">Loading comments...</p> : comments.length === 0 ? <p className="comment-muted">No comments yet. Be the first to leave a helpful message.</p> : <div className="comment-list">{comments.map((comment) => <article className="comment-card" key={comment.id}>
      <button type="button" className="comment-author" onClick={() => void openPublicProfile(comment.user.id)}>
        {comment.user.avatar ? <img src={comment.user.avatar} alt="" /> : <span className="profile-initial">{comment.user.name.charAt(0).toUpperCase()}</span>}
        <span><strong>{comment.user.name}</strong><small>{new Date(comment.created_at).toLocaleString()}</small></span>
      </button>
      <p>{comment.body}</p>
      {!commentsLocked && <button
        type="button"
        className="comment-reply-button"
        onClick={() => {
          setReplyTargetId(replyTargetId === comment.id ? null : comment.id);
          setReplyText("");
          setCommentError("");
        }}
      >
        {replyTargetId === comment.id ? "Cancel reply" : "Reply"}
      </button>}
      {replyTargetId === comment.id && !commentsLocked && <form className="comment-reply-form" onSubmit={submitReply}>
        <textarea
          value={replyText}
          onChange={(event) => setReplyText(event.target.value)}
          maxLength={2000}
          rows={2}
          placeholder="Write your reply..."
        />
        {commentError && <p className="form-error">{commentError}</p>}
        <button className="comment-send-button" type="submit" aria-label="Send reply" title="Send reply" disabled={replySubmitting || !replyText.trim()}>
          {replySubmitting ? "…" : "➤"}
        </button>
      </form>}
      {(comment.replies ?? []).length > 0 && <div className="comment-replies">
        {comment.replies!.map((reply) => <article className="comment-reply-card" key={reply.id}>
          <button type="button" className="comment-author" onClick={() => void openPublicProfile(reply.user.id)}>
            {reply.user.avatar ? <img src={reply.user.avatar} alt="" /> : <span className="profile-initial">{reply.user.name.charAt(0).toUpperCase()}</span>}
            <span><strong>{reply.user.name}</strong><small>{new Date(reply.created_at).toLocaleString()}</small></span>
          </button>
          <p>{reply.body}</p>
        </article>)}
      </div>}
    </article>)}</div>}
    {commentsLocked ? <p className="comment-locked-message">Comments are closed because this item has been resolved.</p> : <form className="comment-form" onSubmit={submitComment}>
      <textarea value={commentText} onChange={(event) => setCommentText(event.target.value)} maxLength={2000} rows={3} placeholder={user ? "Write a helpful comment..." : "Sign in to leave a comment"} />
      {commentError && <p className="form-error">{commentError}</p>}
      <button className="comment-send-button" type="submit" aria-label="Send comment" title="Send comment" disabled={commentSubmitting || !commentText.trim()}>{commentSubmitting ? "…" : "➤"}</button>
    </form>}
  </section>
</div></div></div>}

      {showMessages && <div className="modal-backdrop chat-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowMessages(false)}>
        <div className="modal chat-modal" role="dialog" aria-modal="true" aria-labelledby="messages-title">
          <button className="modal-close" onClick={() => setShowMessages(false)} aria-label="Close messages">×</button>
          <p className="eyebrow">PRIVATE CONVERSATIONS</p>
          <h2 id="messages-title">Messages</h2>
          {chatError && <p className="form-error" role="alert">{chatError}</p>}
          <div className="chat-layout">
            <aside className="chat-conversation-list" aria-label="Your conversations">
              <div className="chat-list-heading">
                <strong>Inbox</strong>
                <button type="button" className="sign-in-link" onClick={() => void loadConversations()}>Refresh</button>
              </div>
              {conversations.length === 0
                ? <p className="chat-empty">No conversations yet. Visit a member's profile and select Message to start chatting.</p>
                : conversations.map((conversation) => <button
                    type="button"
                    key={conversation.id}
                    className={`chat-conversation ${activeConversation?.id === conversation.id ? "active" : ""}`}
                    onClick={() => void openConversation(conversation)}
                  >
                    <span className="chat-avatar">{conversation.user.avatar ? <img src={conversation.user.avatar} alt="" /> : conversation.user.name.charAt(0).toUpperCase()}</span>
                    <span className="chat-conversation-copy">
                      <strong>{conversation.user.name}</strong>
                      <small>{conversation.last_message?.body || "Start a conversation"}</small>
                    </span>
                    {conversation.unread_count > 0 && <span className="chat-unread">{conversation.unread_count}</span>}
                  </button>)}
            </aside>
            <section className="chat-thread" aria-label="Message conversation">
              {activeConversation ? <>
                <div className="chat-thread-heading">
                  <strong>{activeConversation.user.name}</strong>
                  <button type="button" className="sign-in-link chat-back-button" onClick={() => setActiveConversation(null)}>Back to inbox</button>
                </div>
                <div className="chat-message-list">
                  {chatLoading && privateMessages.length === 0
                    ? <p className="chat-empty">Loading messages...</p>
                    : privateMessages.length === 0
                      ? <p className="chat-empty">This is the beginning of your conversation. Say hello!</p>
                      : privateMessages.map((message) => <div key={message.id} className={`chat-message-row ${message.sender_id === currentProfile?.id ? "sent" : "received"}`}>
                          <div className="chat-message-bubble">
                            <p>{message.body}</p>
                            <small>{new Date(message.created_at).toLocaleString()}</small>
                          </div>
                        </div>)}
                </div>
                <form className="chat-compose" onSubmit={sendPrivateMessage}>
                  <textarea
                    value={messageDraft}
                    onChange={(event) => setMessageDraft(event.target.value)}
                    maxLength={5000}
                    rows={2}
                    placeholder="Write a private message..."
                    aria-label="Write a private message"
                  />
                  <button className="button button-primary" type="submit" disabled={messageSending || !messageDraft.trim()}>
                    {messageSending ? "Sending..." : "Send"}
                  </button>
                </form>
              </> : <div className="chat-no-selection">
                <span>✉</span>
                <strong>Your private messages</strong>
                <p>Select a conversation to read and reply, or message someone from their profile.</p>
              </div>}
            </section>
          </div>
        </div>
      </div>}

      {showProfile && selectedProfile && <div className="modal-backdrop profile-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowProfile(false)}>
        <div className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="public-profile-title">
          <button className="modal-close" onClick={() => setShowProfile(false)} aria-label="Close profile">×</button>
          <p className="eyebrow">COMMUNITY MEMBER</p>
          <div className="profile-large-avatar">{selectedProfile.avatar ? <img src={selectedProfile.avatar} alt="" /> : selectedProfile.name.charAt(0).toUpperCase()}</div>
          <h2 id="public-profile-title">{selectedProfile.name}</h2>
          <p className="profile-bio">{selectedProfile.bio || "This member hasn't added a bio yet."}</p>
          {selectedProfile.joined_at && <p className="profile-joined">Member since {new Date(selectedProfile.joined_at).toLocaleDateString()}</p>}
          {selectedProfile.id !== currentProfile?.id && <button className="button button-primary form-submit" onClick={() => void startPrivateChat()} disabled={chatLoading}>{chatLoading ? "Opening chat..." : "Message"}</button>}

        </div>
      </div>}

      {showEditProfile && <div className="modal-backdrop profile-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowEditProfile(false)}>
        <div className="modal profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-profile-title">
          <button className="modal-close" onClick={() => setShowEditProfile(false)} aria-label="Close profile editor">×</button>
          <p className="eyebrow">YOUR ACCOUNT</p>
          <h2 id="edit-profile-title">Edit your profile</h2>
          <div className="profile-large-avatar">{currentProfile?.avatar ? <img src={currentProfile.avatar} alt="Your profile" /> : (user || "U").charAt(0).toUpperCase()}</div>
          <form onSubmit={updateProfile}>
            <label>Full name<input name="name" maxLength={120} defaultValue={currentProfile?.name || user || ""} /></label>
            <label>About you<textarea name="bio" maxLength={500} rows={3} defaultValue={currentProfile?.bio || ""} placeholder="Write a short introduction..." /></label>
            <label>Profile picture<input name="avatar" type="file" accept="image/*" /></label>
            {profileError && <p className="form-error">{profileError}</p>}
            <button className="button button-primary form-submit" type="submit" disabled={profileSaving}>{profileSaving ? "Saving..." : "Save profile"}</button>
          </form>
        </div>
      </div>}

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

      {showReport && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowReport(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><button className="modal-close" onClick={() => setShowReport(false)} aria-label="Close report form">×</button>{submitted ? <div className="success-state"><div className="success-mark">✓</div><p className="eyebrow">THANK YOU</p><h2>Your report is in.</h2><p>We&apos;ll review the details and add your item to the board when it&apos;s ready.</p>{matchSuggestions.length > 0 && <div className="match-panel"><p className="eyebrow">SMART MATCH SUGGESTIONS</p><p className="match-intro">These found items share details with your lost-item report. Please verify ownership with campus staff.</p>{matchSuggestions.map((match) => <article className="match-card" key={match.item.id}><div className={`match-icon ${match.item.tone}`}>{match.item.icon}</div><div><strong>{match.item.name}</strong><span>{match.score}% match · {match.item.location}</span><small>{match.reasons.join(" · ")}</small></div></article>)}</div>}{matchSuggestions.length === 0 && <p className="match-empty">No close matches yet. We&apos;ll keep the report on the board for future review.</p>}<button className="button button-primary" onClick={() => { setSubmitted(false); setShowReport(false); setMatchSuggestions([]); }}>Back to the board <Arrow /></button></div> : <><p className="eyebrow">HELP IT FIND A HOME</p><h2 id="report-title">Report an item</h2><p className="modal-lede">Tell us what happened and where the item was lost or found.</p><form onSubmit={handleReport}><label>What item are you reporting?<input name="title" required placeholder="Item name" /></label><label>Item type<select name="kind" required value={reportKind} onChange={(event) => setReportKind(event.target.value as "found" | "lost")}><option value="lost">I lost something</option><option value="found">I found something</option></select></label><label>Category<select name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.slice(1).map((itemCategory) => <option key={itemCategory}>{itemCategory}</option>)}</select></label><label>Tell us about it<textarea name="description" required placeholder="Color, brand, distinctive details…" rows={4} /></label><label>{reportKind === "lost" ? "Where did you lose it?" : "Where did you find it?"}<input name="location" required placeholder={reportKind === "lost" ? "Where you lost the item" : "Where you found the item"} /></label><label>Posting identity<select name="is_anonymous" defaultValue="0"><option value="0">Post as my profile</option><option value="1">Post anonymously</option></select><small className="anonymous-help">Your comments will still show your real profile.</small></label><label>Upload a photo (optional)</label>
  <div className="photo-choice-row">
    <button type="button" className="photo-choice-button" onClick={() => cameraInputRef.current?.click()}>📷 Take a picture</button>
    <button type="button" className="photo-choice-button" onClick={() => browseInputRef.current?.click()}>📁 Browse files</button>
  </div>
  <input ref={cameraInputRef} className="hidden-photo-input" type="file" accept="image/*" capture="environment" onChange={(event) => { setSelectedPhoto(event.target.files?.[0] ?? null); setReportError(""); }} />
  <input ref={browseInputRef} className="hidden-photo-input" type="file" accept="image/*" onChange={(event) => { setSelectedPhoto(event.target.files?.[0] ?? null); setReportError(""); }} />{selectedPhoto && <div className="selected-photo"><span>{selectedPhoto.name}</span><button type="button" className="sign-in-link" onClick={() => { if (cameraInputRef.current) cameraInputRef.current.value = ""; if (browseInputRef.current) browseInputRef.current.value = ""; setSelectedPhoto(null); }}>Remove photo</button></div>}{reportError && <p className="form-error" role="alert">{reportError}</p>}<button className="button button-primary form-submit" type="submit" disabled={reporting}>{reporting ? "Submitting…" : <>Submit report <Arrow /></>}</button></form></>}</div></div>}
    </main>
  );
}
