"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AuthContext";
import { SkillService, type SkillCategory } from "@/lib/api/skill.service";
import { DeveloperService } from "@/lib/api/developer.service";
import type { ApiSkill } from "@/lib/api/types";
import type { Developer } from "@/lib/types";
import {
  Plus,
  Shield,
  AlertCircle,
  CheckCircle,
  Star,
  Pencil,
  Trash2,
  RefreshCw,
} from "lucide-react";

const CATEGORIES: { value: SkillCategory; label: string; color: string }[] = [
  { value: "LANGUAGE", label: "Language", color: "#3b82f6" },
  { value: "FRAMEWORK", label: "Framework", color: "#8b5cf6" },
  { value: "TOOL", label: "Tool", color: "#f59e0b" },
  { value: "DATABASE", label: "Database", color: "#10b981" },
  { value: "CLOUD", label: "Cloud", color: "#06b6d4" },
];

const DEVELOPERS_PAGE_SIZE = 10;

type AdminTab = "featured" | "skills";

interface PendingEdit {
  id: string;
  name: string;
  category: SkillCategory;
}

function categoryLabel(category: SkillCategory): string {
  return CATEGORIES.find((item) => item.value === category)?.label ?? category;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function describePendingEdit(skill: ApiSkill, pending: PendingEdit): string {
  const changes: string[] = [];
  if (pending.name !== skill.name) {
    changes.push(`rename to "${pending.name}"`);
  }
  if (pending.category !== skill.category) {
    changes.push(`move to ${categoryLabel(pending.category)}`);
  }
  return changes.length > 0 ? changes.join(" and ") : "Apply the changes?";
}

export default function AdminPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [skills, setSkills] = useState<ApiSkill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [skillsError, setSkillsError] = useState("");

  const [developers, setDevelopers] = useState<Developer[]>([]);
  const [developersLoading, setDevelopersLoading] = useState(true);
  const [developersError, setDevelopersError] = useState("");
  const [developerPage, setDeveloperPage] = useState(1);
  const [developerTotalPages, setDeveloperTotalPages] = useState(1);
  const [developersTotal, setDevelopersTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTab>("featured");
  const [featuredBusyId, setFeaturedBusyId] = useState<string | null>(null);
  const developerRequestRef = useRef(0);
  const featuredTabRef = useRef<HTMLButtonElement>(null);
  const skillsTabRef = useRef<HTMLButtonElement>(null);

  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<SkillCategory>("LANGUAGE");
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState<SkillCategory>("LANGUAGE");
  const [pendingEdit, setPendingEdit] = useState<PendingEdit | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Redirect non-admins
  useEffect(() => {
    if (!authLoading && (!user || user.systemRole !== "ADMIN")) {
      router.push("/");
    }
  }, [authLoading, user, router]);

  const loadSkills = useCallback(async () => {
    setSkillsLoading(true);
    setSkillsError("");
    try {
      const data = await SkillService.getAll();
      setSkills(data);
    } catch (err: unknown) {
      setSkillsError(errorMessage(err, "Failed to load skills"));
    } finally {
      setSkillsLoading(false);
    }
  }, []);

  const loadDevelopers = useCallback(
    async (page: number, query = "") => {
      const requestId = ++developerRequestRef.current;
      const term = query.trim();
      setDevelopersLoading(true);
      setDevelopersError("");
      try {
        const result = await DeveloperService.getAll({
          page,
          limit: DEVELOPERS_PAGE_SIZE,
          ...(term ? { search: term } : {}),
        });
        if (requestId !== developerRequestRef.current) return;
        setDevelopers(result.data);
        setDeveloperPage(result.page || page);
        setDeveloperTotalPages(Math.max(1, result.totalPages));
        setDevelopersTotal(result.total);
      } catch (err: unknown) {
        if (requestId !== developerRequestRef.current) return;
        setDevelopersError(errorMessage(err, "Failed to load developers"));
      } finally {
        if (requestId === developerRequestRef.current) {
          setDevelopersLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (user?.systemRole !== "ADMIN") return;
    let cancelled = false;

    void SkillService.getAll()
      .then((data) => {
        if (!cancelled) {
          setSkills(data);
          setSkillsError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSkillsError(errorMessage(err, "Failed to load skills"));
        }
      })
      .finally(() => {
        if (!cancelled) setSkillsLoading(false);
      });

    const requestId = ++developerRequestRef.current;

    void DeveloperService.getAll({ page: 1, limit: DEVELOPERS_PAGE_SIZE })
      .then((result) => {
        if (!cancelled && requestId === developerRequestRef.current) {
          setDevelopers(result.data);
          setDeveloperPage(result.page || 1);
          setDeveloperTotalPages(Math.max(1, result.totalPages));
          setDevelopersTotal(result.total);
          setDevelopersError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled && requestId === developerRequestRef.current) {
          setDevelopersError(errorMessage(err, "Failed to load developers"));
        }
      })
      .finally(() => {
        if (!cancelled && requestId === developerRequestRef.current) {
          setDevelopersLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const clearFeedback = () => {
    setError("");
    setSuccess("");
  };

  const submitSearch = (term: string) => {
    const normalized = term.trim();
    clearFeedback();
    setSearchQuery(normalized);
    setDeveloperPage(1);
    void loadDevelopers(1, normalized);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSearch(searchInput);
  };

  const clearSearch = () => {
    setSearchInput("");
    submitSearch("");
  };

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    current: AdminTab,
  ) => {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const next: AdminTab =
      event.key === "Home"
        ? "featured"
        : event.key === "End"
          ? "skills"
          : current === "featured"
            ? "skills"
            : "featured";
    setActiveTab(next);
    (next === "featured" ? featuredTabRef : skillsTabRef).current?.focus();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    clearFeedback();
    setSaving(true);
    try {
      const created = await SkillService.create({
        name: newName.trim(),
        category: newCategory,
      });
      setSkills((prev) => [...prev, created]);
      setNewName("");
      setSuccess(`"${created.name}" created successfully`);
    } catch (err: unknown) {
      setError(errorMessage(err, "Failed to create skill"));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatured = async (developer: Developer) => {
    clearFeedback();
    setFeaturedBusyId(developer.id);
    try {
      const updated = await DeveloperService.setFeatured(
        developer.id,
        !developer.featured,
      );
      setDevelopers((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...item, featured: updated.featured }
            : item,
        ),
      );
      setSuccess(
        `${updated.name} ${updated.featured ? "is now featured" : "is no longer featured"}.`,
      );
    } catch (err: unknown) {
      setError(errorMessage(err, "Failed to update featured status"));
    } finally {
      setFeaturedBusyId(null);
    }
  };

  const startEdit = (skill: ApiSkill) => {
    clearFeedback();
    setDeletingId(null);
    setPendingEdit(null);
    setEditingId(skill.id);
    setEditName(skill.name);
    setEditCategory(skill.category);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setPendingEdit(null);
  };

  const handleEditReview = (e: React.FormEvent, skill: ApiSkill) => {
    e.preventDefault();
    clearFeedback();
    const trimmed = editName.trim();
    if (!trimmed) {
      setError("Skill name cannot be blank.");
      return;
    }
    if (trimmed === skill.name && editCategory === skill.category) {
      setError("No changes to save.");
      return;
    }
    setPendingEdit({ id: skill.id, name: trimmed, category: editCategory });
  };

  const confirmEdit = async () => {
    if (!pendingEdit) return;
    clearFeedback();
    setActionBusyId(pendingEdit.id);
    try {
      const updated = await SkillService.update(pendingEdit.id, {
        name: pendingEdit.name,
        category: pendingEdit.category,
      });
      setSkills((prev) =>
        prev.map((skill) => (skill.id === updated.id ? updated : skill)),
      );
      setSuccess(`"${updated.name}" updated successfully`);
      setEditingId(null);
      setPendingEdit(null);
    } catch (err: unknown) {
      setError(errorMessage(err, "Failed to update skill"));
      setPendingEdit(null);
    } finally {
      setActionBusyId(null);
    }
  };

  const startDelete = (skill: ApiSkill) => {
    clearFeedback();
    setEditingId(null);
    setPendingEdit(null);
    setDeletingId(skill.id);
  };

  const cancelDelete = () => {
    setDeletingId(null);
  };

  const confirmDelete = async (skill: ApiSkill) => {
    clearFeedback();
    setActionBusyId(skill.id);
    try {
      await SkillService.remove(skill.id);
      setSkills((prev) => prev.filter((item) => item.id !== skill.id));
      setSuccess(`"${skill.name}" deleted`);
      setDeletingId(null);
    } catch (err: unknown) {
      setError(errorMessage(err, "Failed to delete skill"));
      setDeletingId(null);
    } finally {
      setActionBusyId(null);
    }
  };

  // Group skills by category
  const grouped = CATEGORIES.map((cat) => ({
    ...cat,
    skills: skills.filter((s) => s.category === cat.value),
  }));

  if (authLoading || !user || user.systemRole !== "ADMIN") {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "50vh" }}>
        <div className="skeleton" style={{ width: 200, height: 24 }} />
      </div>
    );
  }

  return (
    <div style={{ padding: "40px 24px 80px" }}>
      <div className="container-section" style={{ maxWidth: 880 }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 32 }}>
          <div style={{
            width: 40, height: 40, borderRadius: "var(--radius-md)",
            background: "linear-gradient(135deg, #ef4444, #f97316)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Shield size={20} color="white" />
          </div>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 800, letterSpacing: "-0.5px" }}>Admin Panel</h1>
            <p style={{ fontSize: 14, color: "var(--text-muted)", marginTop: 2 }}>
              Manage featured developers and the skill catalogue
            </p>
          </div>
        </div>

        {/* Feedback */}
        {error && (
          <div
            role="alert"
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "10px 14px", borderRadius: "var(--radius-md)",
              background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)",
              color: "#ef4444", fontSize: 13, marginBottom: 20,
            }}
          >
            <AlertCircle size={15} /> {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            style={{
              display: "flex", alignItems: "center", gap: 8,
              padding: "10px 14px", borderRadius: "var(--radius-md)",
              background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)",
              color: "#22c55e", fontSize: 13, marginBottom: 20,
            }}
          >
            <CheckCircle size={15} /> {success}
          </div>
        )}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Admin sections"
          style={{
            display: "flex",
            gap: 4,
            borderBottom: "1px solid var(--border-base)",
            marginBottom: 24,
          }}
        >
          <button
            ref={featuredTabRef}
            type="button"
            role="tab"
            id="admin-tab-featured"
            aria-selected={activeTab === "featured"}
            aria-controls="admin-panel-featured"
            tabIndex={activeTab === "featured" ? 0 : -1}
            onClick={() => setActiveTab("featured")}
            onKeyDown={(e) => handleTabKeyDown(e, "featured")}
            style={{
              padding: "10px 16px",
              background: "transparent",
              border: "none",
              borderBottom:
                activeTab === "featured"
                  ? "2px solid var(--brand-primary)"
                  : "2px solid transparent",
              color:
                activeTab === "featured"
                  ? "var(--text-primary)"
                  : "var(--text-muted)",
              fontWeight: activeTab === "featured" ? 700 : 500,
              fontSize: 14,
              cursor: "pointer",
              marginBottom: -1,
            }}
          >
            Featured Developers
          </button>
          <button
            ref={skillsTabRef}
            type="button"
            role="tab"
            id="admin-tab-skills"
            aria-selected={activeTab === "skills"}
            aria-controls="admin-panel-skills"
            tabIndex={activeTab === "skills" ? 0 : -1}
            onClick={() => setActiveTab("skills")}
            onKeyDown={(e) => handleTabKeyDown(e, "skills")}
            style={{
              padding: "10px 16px",
              background: "transparent",
              border: "none",
              borderBottom:
                activeTab === "skills"
                  ? "2px solid var(--brand-primary)"
                  : "2px solid transparent",
              color:
                activeTab === "skills"
                  ? "var(--text-primary)"
                  : "var(--text-muted)",
              fontWeight: activeTab === "skills" ? 700 : 500,
              fontSize: 14,
              cursor: "pointer",
              marginBottom: -1,
            }}
          >
            Skills
          </button>
        </div>

        {activeTab === "featured" && (
          <div
            role="tabpanel"
            id="admin-panel-featured"
            aria-labelledby="admin-tab-featured"
          >
        {/* Featured developers */}
        <section
          className="card"
          aria-labelledby="featured-developers-heading"
          style={{ padding: 24, marginBottom: 28 }}
        >
          <div style={{
            display: "flex", alignItems: "flex-start", justifyContent: "space-between",
            gap: 12, marginBottom: 16, flexWrap: "wrap",
          }}>
            <div>
              <h2 id="featured-developers-heading" style={{ fontSize: 15, fontWeight: 700 }}>
                Featured Developers
              </h2>
              <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                Changes appear on the home page within its 300 s cache window.
              </p>
            </div>
            {developersError && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  void loadDevelopers(developerPage, searchQuery)
                }
              >
                <RefreshCw size={14} /> Retry
              </button>
            )}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            style={{
              display: "flex",
              gap: 8,
              alignItems: "flex-end",
              flexWrap: "wrap",
              marginBottom: 16,
            }}
          >
            <div style={{ flex: 1, minWidth: 200 }}>
              <label
                htmlFor="developer-search"
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "var(--text-muted)",
                  display: "block",
                  marginBottom: 4,
                }}
              >
                Search developers
              </label>
              <input
                id="developer-search"
                className="input"
                type="search"
                placeholder="Name, username or role"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ height: 40 }}>
              Search
            </button>
            {(searchInput || searchQuery) && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ height: 40 }}
                onClick={clearSearch}
              >
                Clear
              </button>
            )}
          </form>

          {!developersLoading && !developersError && (
            <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 8 }}>
              {searchQuery
                ? `${developersTotal} matching ${developersTotal === 1 ? "developer" : "developers"} for "${searchQuery}"`
                : `${developersTotal} ${developersTotal === 1 ? "developer" : "developers"}`}
              {" · "}Page {developerPage} of {developerTotalPages}
            </p>
          )}

          {developersLoading ? (
            <div role="status" aria-label="Loading developers" style={{ display: "grid", gap: 10 }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: 44, borderRadius: "var(--radius-md)" }} />
              ))}
            </div>
          ) : developersError ? (
            <p role="alert" style={{ fontSize: 13, color: "#ef4444" }}>{developersError}</p>
          ) : developers.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>
              {searchQuery
                ? `No developers match "${searchQuery}".`
                : "No developers found."}
            </p>
          ) : (
            <>
              <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {developers.map((developer) => (
                  <li
                    key={developer.id}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      gap: 12, padding: "12px 0", borderBottom: "1px solid var(--border-base)",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <p style={{ fontWeight: 600, fontSize: 14 }}>{developer.name}</p>
                      <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                        @{developer.username} · {developer.seniority} {developer.role}
                      </p>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${developer.featured ? "btn-primary" : "btn-ghost"}`}
                      aria-pressed={developer.featured}
                      aria-label={`Featured status for ${developer.name}`}
                      disabled={featuredBusyId === developer.id}
                      onClick={() => void handleToggleFeatured(developer)}
                    >
                      <Star size={14} fill={developer.featured ? "currentColor" : "none"} />
                      {featuredBusyId === developer.id
                        ? "Saving…"
                        : developer.featured
                          ? "Featured"
                          : "Not featured"}
                    </button>
                  </li>
                ))}
              </ul>
              {developerTotalPages > 1 && (
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  gap: 12, marginTop: 16,
                }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={developerPage <= 1}
                    onClick={() =>
                      void loadDevelopers(developerPage - 1, searchQuery)
                    }
                  >
                    Previous page
                  </button>
                  <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    Page {developerPage} of {developerTotalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={developerPage >= developerTotalPages}
                    onClick={() =>
                      void loadDevelopers(developerPage + 1, searchQuery)
                    }
                  >
                    Next page
                  </button>
                </div>
              )}
            </>
          )}
        </section>
          </div>
        )}

        {activeTab === "skills" && (
          <div
            role="tabpanel"
            id="admin-panel-skills"
            aria-labelledby="admin-tab-skills"
          >
        {/* Create skill form */}
        <div className="card" style={{ padding: 24, marginBottom: 28 }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>Add New Skill</h2>
          <form onSubmit={handleCreate} style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <label
                htmlFor="new-skill-name"
                style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 6 }}
              >
                Skill Name
              </label>
              <input
                id="new-skill-name"
                className="input"
                placeholder="e.g. Rust, Docker, Next.js"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>
            <div style={{ minWidth: 150 }}>
              <label
                htmlFor="new-skill-category"
                style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 6 }}
              >
                Category
              </label>
              <select
                id="new-skill-category"
                className="input"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as SkillCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="btn btn-primary"
              style={{ display: "flex", alignItems: "center", gap: 6, height: 42 }}
            >
              <Plus size={16} />
              {saving ? "Creating…" : "Add Skill"}
            </button>
          </form>
        </div>

        {/* Skills catalogue grouped by category */}
        <section aria-labelledby="skill-catalogue-heading">
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            gap: 12, marginBottom: 16,
          }}>
            <h2 id="skill-catalogue-heading" style={{ fontSize: 15, fontWeight: 700 }}>
              Skill Catalogue
            </h2>
            {skillsError && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void loadSkills()}
              >
                <RefreshCw size={14} /> Retry
              </button>
            )}
          </div>

          {skillsLoading ? (
            <div role="status" aria-label="Loading skills" style={{ display: "grid", gap: 16 }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: 120, borderRadius: "var(--radius-lg)" }} />
              ))}
            </div>
          ) : skillsError ? (
            <p role="alert" style={{ fontSize: 13, color: "#ef4444" }}>{skillsError}</p>
          ) : (
            <div style={{ display: "grid", gap: 20 }}>
              {grouped.map((group) => (
                <div key={group.value} className="card" style={{ padding: 24 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <span style={{
                      width: 10, height: 10, borderRadius: "50%",
                      background: group.color, flexShrink: 0,
                    }} />
                    <h3 style={{ fontSize: 14, fontWeight: 700 }}>
                      {group.label}
                    </h3>
                    <span style={{
                      fontSize: 11, color: "var(--text-muted)", fontWeight: 500,
                      background: "var(--bg-elevated)", padding: "2px 8px",
                      borderRadius: "var(--radius-full)",
                    }}>
                      {group.skills.length}
                    </span>
                  </div>
                  {group.skills.length === 0 ? (
                    <p style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>
                      No skills in this category yet.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-start" }}>
                      {group.skills.map((skill) => {
                        const isEditing = editingId === skill.id;
                        const isDeleting = deletingId === skill.id;
                        const isBusy = actionBusyId === skill.id;
                        const editPending =
                          pendingEdit?.id === skill.id ? pendingEdit : null;

                        if (isEditing) {
                          return (
                            <div
                              key={skill.id}
                              style={{
                                flexBasis: "100%",
                                padding: 12,
                                borderRadius: "var(--radius-md)",
                                border: "1px solid var(--border-base)",
                                background: "var(--bg-elevated)",
                              }}
                            >
                              {editPending ? (
                                <div role="group" aria-label={`Confirm edit ${skill.name}`}>
                                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                                    Confirm changes to &ldquo;{skill.name}&rdquo;
                                  </p>
                                  <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
                                    {describePendingEdit(skill, editPending)}
                                  </p>
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      aria-label={`Confirm edit ${skill.name}`}
                                      disabled={isBusy}
                                      onClick={() => void confirmEdit()}
                                    >
                                      {isBusy ? "Saving…" : "Confirm edit"}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      disabled={isBusy}
                                      onClick={cancelEdit}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <form onSubmit={(e) => handleEditReview(e, skill)}>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
                                    <div style={{ flex: 1, minWidth: 180 }}>
                                      <label
                                        htmlFor={`edit-skill-name-${skill.id}`}
                                        style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 4 }}
                                      >
                                        Skill name for {skill.name}
                                      </label>
                                      <input
                                        id={`edit-skill-name-${skill.id}`}
                                        className="input"
                                        value={editName}
                                        onChange={(e) => setEditName(e.target.value)}
                                      />
                                    </div>
                                    <div style={{ minWidth: 150 }}>
                                      <label
                                        htmlFor={`edit-skill-category-${skill.id}`}
                                        style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", display: "block", marginBottom: 4 }}
                                      >
                                        Category for {skill.name}
                                      </label>
                                      <select
                                        id={`edit-skill-category-${skill.id}`}
                                        className="input"
                                        value={editCategory}
                                        onChange={(e) => setEditCategory(e.target.value as SkillCategory)}
                                      >
                                        {CATEGORIES.map((c) => (
                                          <option key={c.value} value={c.value}>{c.label}</option>
                                        ))}
                                      </select>
                                    </div>
                                    <button
                                      type="submit"
                                      className="btn btn-primary btn-sm"
                                      style={{ height: 40 }}
                                    >
                                      Save changes
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      style={{ height: 40 }}
                                      onClick={cancelEdit}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        }

                        if (isDeleting) {
                          return (
                            <div
                              key={skill.id}
                              role="group"
                              aria-label={`Confirm delete ${skill.name}`}
                              style={{
                                flexBasis: "100%",
                                padding: 12,
                                borderRadius: "var(--radius-md)",
                                border: "1px solid rgba(239,68,68,0.4)",
                                background: "rgba(239,68,68,0.08)",
                              }}
                            >
                              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                                Delete &ldquo;{skill.name}&rdquo;?
                              </p>
                              <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 10 }}>
                                This removes the skill from every developer profile that has it.
                                Other skills and projects are not affected. This cannot be undone.
                              </p>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  aria-label={`Confirm delete ${skill.name}`}
                                  disabled={isBusy}
                                  onClick={() => void confirmDelete(skill)}
                                >
                                  {isBusy ? "Deleting…" : "Confirm delete"}
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  disabled={isBusy}
                                  onClick={cancelDelete}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          );
                        }

                        return (
                          <span
                            key={skill.id}
                            style={{
                              display: "inline-flex", alignItems: "center", gap: 6,
                              fontSize: 13, padding: "5px 8px 5px 12px",
                              background: `${group.color}15`,
                              color: group.color,
                              border: `1px solid ${group.color}30`,
                              borderRadius: "var(--radius-full)",
                              fontWeight: 500,
                            }}
                          >
                            {skill.name}
                            <button
                              type="button"
                              aria-label={`Edit ${skill.name}`}
                              title={`Edit ${skill.name}`}
                              onClick={() => startEdit(skill)}
                              style={{
                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                width: 24, height: 24, borderRadius: "50%",
                                border: "none", background: "transparent",
                                color: "inherit", cursor: "pointer",
                              }}
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${skill.name}`}
                              title={`Delete ${skill.name}`}
                              onClick={() => startDelete(skill)}
                              style={{
                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                width: 24, height: 24, borderRadius: "50%",
                                border: "none", background: "transparent",
                                color: "inherit", cursor: "pointer",
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
          </div>
        )}

        {/* Stats */}
        <div style={{
          marginTop: 28, padding: "16px 24px",
          background: "var(--bg-elevated)", borderRadius: "var(--radius-lg)",
          border: "1px solid var(--border-base)",
          display: "flex", justifyContent: "space-between", alignItems: "center",
          fontSize: 13, color: "var(--text-muted)",
        }}>
          <span>Total skills: <strong style={{ color: "var(--text-primary)" }}>{skills.length}</strong></span>
          <span>Logged in as <strong style={{ color: "var(--brand-primary)" }}>{user.email}</strong></span>
        </div>
      </div>
    </div>
  );
}
