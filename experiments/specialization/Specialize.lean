/-!
# From a finite program to mutually recursive functions

The model starts after parsing and name resolution. Node addresses and
function numbers are in range by construction. Arithmetic and truth are
parameters shared by both semantics. There is no appeal to field laws.
-/

namespace Kaleidoscope

variable {V Op : Type} {n k : Nat}

inductive Node (V Op : Type) (n k : Nat) where
  | arg
  | lit (v : V)
  | binary (op : Op) (a b : Fin n)
  | branch (cond yes no : Fin n)
  | call (f : Fin k) (arg : Fin n)

structure Program (V Op : Type) (n k : Nat) where
  node : Fin n → Node V Op n k
  root : Fin k → Fin n
  apply : Op → V → V → V
  truth : V → Bool

variable (p : Program V Op n k)

/-- Finite derivations of source evaluations. A call evaluates its argument
    in the caller, then replaces the input. Only the chosen branch is visited. -/
inductive Eval : Fin n → V → V → Prop where
  | arg {i x} : p.node i = .arg → Eval i x x
  | lit {i x v} : p.node i = .lit v → Eval i x v
  | binary {i x op a b u v} :
      p.node i = .binary op a b → Eval a x u → Eval b x v →
      Eval i x (p.apply op u v)
  | branch {i x c a b v y} :
      p.node i = .branch c a b → Eval c x v →
      Eval (if p.truth v then a else b) x y → Eval i x y
  | call {i x f a v y} :
      p.node i = .call f a → Eval a x v → Eval (p.root f) v y → Eval i x y

abbrev Cont (n : Nat) (V : Type) := Fin n → V → Option V
abbrev Body (n : Nat) (V : Type) := Cont n V → V → Option V

/-- Generate a family of bodies without unfolding recursive calls. The
    continuation stands for an invocation of another specialized node. -/
def specialize (i : Fin n) : Body n V :=
  match p.node i with
  | .arg => fun _ x => some x
  | .lit v => fun _ _ => some v
  | .binary op a b =>
      fun go x => do
        let u ← go a x
        let v ← go b x
        return p.apply op u v
  | .branch c a b =>
      fun go x => do
        let v ← go c x
        go (if p.truth v then a else b) x
  | .call f a =>
      let body := p.root f
      fun go x => do
        let arg ← go a x
        go body arg

/-- Fuel bounds nested node visits in the model. The native function has no counter. -/
def run (table : Fin n → Body n V) : Nat → Cont n V
  | 0 => fun _ _ => none
  | d + 1 => fun i => table i (run table d)

variable {p} {i : Fin n} {x y : V}

theorem sound {d : Nat} (h : run (specialize p) d i x = some y) :
    Eval p i x y := by
  induction d generalizing i x y
  case succ d ih =>
    cases e : p.node i <;> simp [run, specialize, e, Option.bind_eq_some_iff] at h
    case binary =>
      obtain ⟨_, ha, _, hb, rfl⟩ := h
      exact .binary e (ih ha) (ih hb)
    case call =>
      obtain ⟨_, ha, hb⟩ := h
      exact .call e (ih ha) (ih hb)
    case branch =>
      obtain ⟨_, hc, hb⟩ := h
      exact .branch e (ih hc) (ih hb)
    case arg => exact h ▸ Eval.arg e
    case lit => exact h ▸ Eval.lit e
  case zero => simp [run] at h

/-- Every finite source derivation succeeds at all sufficiently large depths. -/
theorem complete (h : Eval p i x y) :
    ∃ bound, ∀ d, bound ≤ d → run (specialize p) d i x = some y := by
  induction h with
  | binary e _ _ ha hb | branch e _ _ ha hb | call e _ _ ha hb =>
    obtain ⟨u, hu⟩ := ha
    obtain ⟨v, hv⟩ := hb
    refine ⟨max u v + 1, fun | 0, h => nomatch h | d + 1, hd => ?_⟩
    have bounds := Nat.max_le.mp (Nat.le_of_succ_le_succ hd)
    simp [run, specialize, e, hu d bounds.1, hv d bounds.2]
  | arg e | lit e =>
    refine ⟨1, fun | 0, h => nomatch h | _ + 1, _ => ?_⟩
    simp [run, specialize, e]

/-- The family of specialized bodies computes exactly the source relation. -/
theorem correctness :
    Eval p i x y ↔ ∃ d, run (specialize p) d i x = some y := by
  refine ⟨fun h => ?_, fun ⟨_, h⟩ => sound h⟩
  exact (complete h).elim fun b hb => ⟨b, hb b (Nat.le_refl b)⟩

end Kaleidoscope
