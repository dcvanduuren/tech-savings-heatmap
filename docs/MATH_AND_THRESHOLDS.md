# kept. — Math, Formulas & Thresholds Reference

This document summarizes the core equations, percentages, and mathematical thresholds used throughout **kept.** (`tech-savings-heatmap`). It serves as our definitive reference for how data flows and how decisions are calibrated.

---

## 1. Core Economic Equations

All calculations use **ballpark monthly values in EUR** derived from annual bands:

$$
\text{Gross Monthly} = \frac{\text{Gross Annual}}{12}
$$

$$
\text{Net Monthly} = \text{calculateTax}(\text{Gross Annual}, \text{CountryCode}, \dots) \div 12
$$

$$
\text{Effective Deduction Rate} = \frac{\text{Gross Monthly} - \text{Net Monthly}}{\text{Gross Monthly}}
$$

$$
\text{Monthly Kept (Savings)} = \text{Net Monthly} - (\text{Rent} + \text{Living})
$$

---

## 2. Purchasing Power & Sleeper City Selection

Sleeper Cities are **not** selected by static upfront lists. Instead, they are dynamically evaluated on every render based on the user's active **Area Scope**, **Role**, and **Seniority**.

### A. The Purchasing Power Multiple

$$
\text{Purchasing Power Multiple} = \frac{\text{Net Monthly Pay}}{\text{Rent} + \text{Living}}
$$

* **High-Cost Capitals (e.g., London, Amsterdam, Paris):** Multiples range between **$1.25\times$ and $1.50\times$**. Most income goes to essential survival expenses; lifestyle upgrades (dining, central flats, trips) directly hurt savings.
* **Purchasing Power Sleepers:** Multiples range between **$2.50\times$ and $5.00\times$**. Essential living takes a modest slice of net pay, making lifestyle upgrades frictionless.

### B. High-Income Exclusion Filter
> *"No one sleeps on cities where income is already sky-high."*

Cities are disqualified from Sleeper status if they fall into either of these categories:
1. **Top 20% Net Income within the Active Pool:** The upper quintile of net earners in the current scope is automatically excluded (e.g., Zurich, Geneva, Seattle, San Francisco).
2. **Absolute Ceiling of €8,000/mo Net:** Any city where senior net compensation exceeds €8,000/month is disqualified from being called a "sleeper."

### C. Quota
* From the eligible candidate pool, the **top ~13%** (the target 10–15% bracket) by Purchasing Power Multiple are tagged as **Sleeper Hubs** (`isUnderdog: true`).
* Formula: $\text{Quota} = \max(1, \operatorname{round}(N_{\text{active}} \times 0.13))$

---

## 3. Lifestyle Profile Multipliers

Users can toggle their lifestyle profile in the sidebar. This adjusts both rent and non-rent cost of living (COL) before calculating Net Kept and Purchasing Power:

| Lifestyle | Living Multiplier | Rent Target | Description |
| :--- | :---: | :--- | :--- |
| **Monk** (`🧘`) | **$0.75\times$** ($-25\%$) | Outer Rent ($85\% \text{outer} + 15\% \text{center}$) | Frugal outer flat, meal prepping, minimal spending |
| **Citizen** (`☕`) | **$1.00\times$** (Standard) | Midpoint ($50\% \text{outer} + 50\% \text{center}$) | Standard balanced urban rent and normal spending benchmark |
| **Baller** (`🍾`) | **$1.40\times$** ($+40\%$) | Prime Central ($15\% \text{outer} + 85\% \text{center}$) | Prime central flat, frequent dining out, nightlife & weekend trips |

### Lavish Upgrade Buffer (Shown in Modal)

$$
\Delta_{\text{lavish}} = \max\Big(80, \big(\text{Rent}_{\text{center}} - \text{Rent}_{\text{mid}}\big) \times 0.75 + \text{Living} \times 0.40\Big)
$$

This tells the user the exact additional EUR cost per month to live at prime central standards with abundant dining out.

---

## 4. Map Heatmap & Glow Calibration (Inverted S-Curve)

When an Area Scope (e.g., Europe, Asia-Pacific, or Worldwide) is selected, glowing orbs are calibrated relative to the visible scope using an **Inverted S-Curve** modulation:

### A. Inverted S-Curve Formulation
Within the active selection, the percentile rank $P \in [0, 1]$ is computed:

$$
P = \frac{\operatorname{rank}(\text{city})}{\max(1, N_{\text{visible}} - 1)}
$$

Center shifted to the right ($P_0 = 0.58$, $\gamma = \ln(0.5)/\ln(0.58) \approx 1.272$) to suppress bottom-tier glare while keeping the upper tier at full strength:

$$
P_{\text{shifted}} = P^{1.272}
$$

$$
S_{\text{inv}}(P_{\text{shifted}}) = P_{\text{shifted}} + 0.07 \cdot \sin(2\pi P_{\text{shifted}})
$$

$$
\text{Intensity} = S_{\text{inv}}(P_{\text{shifted}}) \times \Big(0.72 + 0.28 \cdot (\text{Linear Ratio})^{0.75}\Big)
$$

### B. Visual Output Parameters

* **Bottom Take-off:** Rises smoothly out of $0$, with lower-tier hubs having gentle, subdued pin glow.
* **Middle Plateau ($P \approx 0.35$ to $0.65$):** Flattened slope ($S'_{\text{inv}} \approx 0.12$) creates a calm, stable plateau across the broad middle-tier European cities (Madrid, Milan, Vienna, Berlin), preventing visual noise and clutter.
* **Top Rocket Acceleration ($P \ge 0.75$):** The curve accelerates steeply upwards into the upper quintile (London, Amsterdam, Copenhagen) and peaks at $1.0$ for the true economic kings (Zurich, Geneva), making them command the map with dramatic distinction.
* **Peak Output:** Orb size expands up to **$1.40\times$** and peak alpha reaches **$0.76$**.
* **Resting Dot Marker Size:** **`6px` uniform across all 200 cities on the planet** (expands to `9px` when hovered or selected).
* **Resting Opacity:** In-scope hubs at `1.0`, unselected hubs at `0.82` (clean, visible, clickable).
* **Sleeper Center Cutout & Accent:** Sleeper markers preserve a gentle champagne-cream core (`#f3e4ae`, ~10% less vibrant to blend harmoniously with standard dots) and subtle ring (`0 0 0 0.5px rgba(243, 226, 170, 0.55)`). For glowing sleepers, the unscaled halo wrapper masks strictly the exact physical boundary of the marker (`3px` radius with a `0.8px` anti-alias to `3.8px`), ensuring zero dark gap/transparent orb around the marker while preventing core white light from washing out the champagne hue.
