import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Save, Tag, AlignLeft, CopyPlus, Pencil, CircleAlert, CircleCheck, Loader2, Globe, Lock } from "lucide-react";
import { db, auth, verifyHuman } from "./firebase";
import { collection, addDoc, doc, getDocs, query, where, updateDoc, serverTimestamp } from "firebase/firestore";
import { DRAFT_KEY, editorPath, tagDraft } from "../game/src/stage_io.js";
import { thumbnailFor } from "./stageImage";
import { realUser } from "./authUser";
import { authorFields, getProfile } from "./profileApi";
import { slugForSave } from "./stageUrls";

const MAX_NAME = 60;

// The author's stages, to keep a new stage's address unique among them.
// Not needed when the stage already has a slug, which is never changed.
const myOtherStages = async (uid, stage) => {
  if (stage?.slug) return [];
  const snapshot = await getDocs(query(collection(db, "stages"), where("userId", "==", uid)));
  return snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }));
};

// A copy must be tellable from its original in a list of stages.
const copyName = (name, original) => {
  if (name !== (original || "").trim()) return name;
  const suffix = " (copy)";
  return name.slice(0, MAX_NAME - suffix.length) + suffix;
};

// Saves the stage the editor just built, or updates one that already exists.
// When there is an existing stage the two are separate buttons: "Update stage"
// replaces it, "Save as a new stage" leaves it alone. Creating one moves to
// that stage's own page, so pressing save again updates it, not a duplicate.
//
// This replaces the old EditStageForm, which was never mounted and whose
// updateDoc wrote `mapData: stageData.description` — saving a stage through it
// would have overwritten the layout with the description text.
function AddStageForm({ mapData, stage, notice, onSaved }) {
  const navigate = useNavigate();
  const editing = !!stage?.id;

  const [formData, setFormData] = useState({
    name: stage?.name || "",
    description: stage?.description || "",
    // Stages saved before this flag existed have no field and were always in
    // the gallery, so only an explicit false means unpublished. New stages
    // start unpublished: going public is a deliberate choice.
    published: editing ? stage.published !== false : false,
  });
  const [status, setStatus] = useState(notice ? { kind: "ok", text: notice } : null);
  const [saving, setSaving] = useState(false);

  // The editor starts from the draft in localStorage, so hand this stage over
  // before going there. For a stage just built this rewrites the same data; for
  // a stored stage it is what makes "edit" open the stage rather than a blank
  // canvas. Only ever called from the button, so viewing a stored stage does
  // not quietly replace a draft in progress.
  const openEditor = () => {
    try {
      if (mapData) window.localStorage.setItem(DRAFT_KEY, mapData);
      tagDraft(stage?.id);
    } catch (error) {
      console.warn("Could not hand the stage to the editor:", error);
    }
    navigate(editorPath(stage?.id));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const save = async ({ asNew }) => {
    const updating = editing && !asNew;

    // An anonymous session (from rating) cannot save stages.
    const user = realUser(auth.currentUser);
    if (!user) {
      setStatus({ kind: "error", text: "You must be signed in to save a stage." });
      return;
    }

    if (!formData.name.trim()) {
      setStatus({ kind: "error", text: "Give the stage a name." });
      return;
    }

    if (!mapData) {
      setStatus({ kind: "error", text: "There is no stage to save. Build one first." });
      return;
    }

    // Only the author may change a stored stage. SaveBuildPage already refuses
    // to render this form for someone else's stage; this is the second lock, so
    // that a future page cannot reintroduce the hole by mounting the form.
    if (updating && stage.userId && stage.userId !== user.uid) {
      setStatus({ kind: "error", text: "This stage belongs to another player." });
      return;
    }

    setSaving(true);
    setStatus({ kind: "info", text: updating ? "Updating…" : "Saving…" });

    // A base64 PNG of the stage, stored on the document. Returns null rather
    // than throwing if the sprites fail to load or the image comes out too
    // large, so a thumbnail problem can never stop a stage being saved.
    const thumbnail = await thumbnailFor(mapData);

    // Invisible reCAPTCHA (App Check). No challenge is shown; this only fails
    // when the browser scores as a bot or reCAPTCHA cannot load.
    try {
      await verifyHuman();
    } catch (error) {
      console.error("App Check verification failed:", error);
      setStatus({ kind: "error", text: "We could not verify this browser. Reload the page and try again." });
      setSaving(false);
      return;
    }

    try {
      // Public identity only: handle (if chosen) and initials. Updates also
      // strip the Google name/email that older stages carried; the rules
      // refuse any author write that still has them.
      const profile = await getProfile(user.uid);
      const author = authorFields(user, profile?.handle, { forUpdate: updating });

      const others = await myOtherStages(user.uid, updating ? stage : null);

      if (updating) {
        // mapData is deliberately included: editing a stage keeps whatever
        // layout is on screen, which is the one being previewed.
        await updateDoc(doc(db, "stages", stage.id), {
          name: formData.name.trim(),
          description: formData.description,
          mapData,
          // Only written when we have one, so a failed render leaves the
          // existing thumbnail in place rather than blanking it.
          ...(thumbnail ? { thumbnail } : {}),
          published: formData.published,
          // Kept once set, so a rename does not break shared links. Older
          // stages get theirs here.
          slug: slugForSave(stage, formData.name.trim(), others),
          ...author,
          updatedAt: serverTimestamp(),
        });
      } else {
        const name = editing ? copyName(formData.name.trim(), stage.name) : formData.name.trim();
        const created = await addDoc(collection(db, "stages"), {
          name,
          description: formData.description,
          mapData,
          ...(thumbnail ? { thumbnail } : {}),
          // A copy never goes public by itself: the switch on screen is about
          // the original.
          published: editing ? false : formData.published,
          slug: slugForSave(null, name, others),
          userId: user.uid,
          ...author,
          createdAt: serverTimestamp(),
        });

        // The draft is this new stage now: going back to the editor and
        // saving again must update it, not the one it was copied from.
        tagDraft(created.id);
        if (onSaved) onSaved();
        navigate(`/save/${created.id}`, {
          replace: !editing,
          state: {
            notice: editing
              ? `Saved as a new stage, “${name}”. “${stage.name || "The original"}” was not changed. You are now editing the new one.`
              : "Stage saved. Any more changes here will update it.",
          },
        });
        return;
      }

      setStatus({ kind: "ok", text: `“${formData.name.trim()}” updated.` });
      if (onSaved) onSaved({ name: formData.name.trim(), mapData });
    } catch (error) {
      console.error("Error saving stage:", error);
      setStatus({ kind: "error", text: "Could not save the stage. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); save({ asNew: false }); }}>
      <div className="field">
        <label htmlFor="stage-name">
          <Tag className="icon" aria-hidden="true" />Stage name
        </label>
        <input
          id="stage-name"
          type="text"
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="Castle of doom"
          maxLength={MAX_NAME}
        />
      </div>

      <div className="field">
        <label htmlFor="stage-description">
          <AlignLeft className="icon" aria-hidden="true" />Description
        </label>
        <textarea
          id="stage-description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="How should this stage be played?"
          maxLength={400}
        />
      </div>

      <div className="field">
        <label className="switch" htmlFor="stage-published">
          <input
            id="stage-published"
            type="checkbox"
            role="switch"
            checked={formData.published}
            onChange={(e) => setFormData((prev) => ({ ...prev, published: e.target.checked }))}
          />
          <span className="switch-track" aria-hidden="true"><span className="switch-thumb" /></span>
          <span className="switch-text">
            {formData.published
              ? <><Globe className="icon" aria-hidden="true" />Published</>
              : <><Lock className="icon" aria-hidden="true" />Not published</>}
          </span>
        </label>
        <p className="hint">
          {formData.published
            ? "Listed in Latest stages for everyone to play."
            : "Hidden from Latest stages. Only people with the link can play it."}
        </p>
      </div>

      <div className="actions">
        <button type="submit" className="primary" disabled={saving}>
          {saving
            ? <Loader2 className="icon spin" aria-hidden="true" />
            : <Save className="icon" aria-hidden="true" />}
          {editing ? "Update stage" : "Save stage"}
        </button>
        {editing && (
          <button type="button" disabled={saving} onClick={() => save({ asNew: true })}>
            <CopyPlus className="icon" aria-hidden="true" />
            Save as a new stage
          </button>
        )}
        <button type="button" onClick={openEditor}>
          <Pencil className="icon" aria-hidden="true" />
          {editing ? "Open in the editor" : "Back to editing"}
        </button>
      </div>

      {editing && (
        <p className="hint save-choice">
          <strong>Update stage</strong> replaces “{stage.name || "Untitled stage"}”, keeping its link and ratings.{" "}
          <strong>Save as a new stage</strong> leaves it as it is and makes a separate copy, not published.
        </p>
      )}

      {status && (
        <p className={`status ${status.kind === "error" ? "is-error" : status.kind === "ok" ? "is-ok" : ""}`}>
          {status.kind === "error" && <CircleAlert className="icon" aria-hidden="true" />}
          {status.kind === "ok" && <CircleCheck className="icon" aria-hidden="true" />}
          {status.kind === "info" && <Loader2 className="icon spin" aria-hidden="true" />}
          {status.text}
        </p>
      )}
    </form>
  );
}

export default AddStageForm;
