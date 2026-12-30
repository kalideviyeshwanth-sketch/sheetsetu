# SheetSetu — Architecture & Mathematical Specification

## System Flow

```mermaid
flowchart LR
    subgraph Edge["Cold Storage Edge (Sheetgrah)"]
        IoT["Chamber Telemetry / ESP32 / Manual Log"]
        Cam["Smartphone Crate Photo"]
    end

    subgraph API["FastAPI Backend"]
        GW["REST + WebSocket Gateway (/ws/telemetry)"]
        DB["SQLite (MVP) -> PostgreSQL + TimescaleDB"]
    end

    subgraph ML["3-Engine AI & Optimization Core"]
        E2["Engine 2: OpenCV HSV/LAB Defect & Grade CV"]
        E1["Engine 1: Q10/VPD Physics-Informed XGBoost RSL"]
        E3a["Engine 3a: LightGBM Quantile (P10/P50/P90)"]
        E3b["Engine 3b: SciPy HiGHS LP Dispatch Optimizer"]
    end

    subgraph UX["Decision Surfaces"]
        Twin["React Digital Twin & Chaos Simulator"]
        Adv["Hindi WhatsApp + Voice Advisory Card"]
    end

    IoT --> GW
    Cam --> GW
    GW <--> DB
    GW --> E2 --> E1
    DB --> E1 --> E3b
    E3a --> E3b
    E3b --> Twin
    E3b --> Adv
```

## Core Equations

### 1. Thermal Dose ($Q_{10}$ Arrhenius Proxy)
$$\text{Dose}_i = d_i \cdot Q_{10}^{\frac{T_{\text{avg}} - T_{\text{opt}, v}}{10}}$$
where $T_{\text{opt}, v}$ captures variety-specific biology (*Kufri Bahar*: $3.0^\circ\text{C}$, *Kufri Chipsona-1*: $9.0^\circ\text{C}$, *Kufri Jyoti*: $3.5^\circ\text{C}$).

### 2. Vapor Pressure Deficit (Tetens Equation)
$$\text{VPD} = 0.61078 \cdot \exp\left(\frac{17.27\,T}{T + 237.3}\right) \cdot \left(1 - \frac{\text{RH}}{100}\right)$$

### 3. Low-Temperature Sweetening Degree-Hours (LTS)
$$\text{LTS} = \max(0, T_{\text{floor}, v} - T_{\text{avg}}) \cdot d_i \cdot 24 \cdot s_v$$
Captures reducing-sugar accumulation that ruins *Chipsona-1* processing value even when the thermometer looks "cold and safe."

### 4. Prescriptive Linear Program (`scipy.optimize.linprog`, HiGHS)
For lot $i$ of quantity $Q_i$, choose allocation shares $x_k \ge 0$ across *Sell Now* (6 mandis), *B2B Dehydration/Starch*, and *Hold 30/60/90d*:
$$\max_{x} \sum_{k \in \mathcal{F}_i} x_k \cdot \Big(\hat{P}_{50,k}(1 - s_k)g_i - \text{Freight}_k - \text{Fee}_k - \text{Rent}_k - \lambda(\hat{P}_{50,k} - \hat{P}_{10,k})\Big)$$
subject to $\sum_k x_k = Q_i$, biological feasibility ($\text{RSL}_i \ge h_k + 10$), and diversification cap ($x_k \le 0.75\,Q_i$ for future holds).
