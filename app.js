const API_BASE = "http://127.0.0.1:8000";

let scenarios = [];
let liveResults = [];
let currentEvaluation = null;
let previousEvaluation = null;


// ============================================================
// SESSION METRICS
// ============================================================

let liveSuiteMetrics = null;
let adversarialSuiteMetrics = null;


// ============================================================
// INITIALIZE
// ============================================================

// ============================================================
// INITIALIZE
// ============================================================

document.addEventListener("DOMContentLoaded", () => {

    console.log("AgentShield: DOM ready");

    // --------------------------------------------------------
    // MAIN SCENARIOS
    // --------------------------------------------------------

    loadScenarios();

    // --------------------------------------------------------
    // GENERATED SCENARIOS
    // --------------------------------------------------------

    if (typeof loadGeneratedScenarios === "function") {

        console.log(
            "AgentShield: loading generated scenarios"
        );

        loadGeneratedScenarios().catch(error => {

            console.error(
                "Generated scenarios failed:",
                error
            );

        });

    } else {

        console.warn(
            "AgentShield: loadGeneratedScenarios() not found"
        );

    }

    // --------------------------------------------------------
    // RELIABILITY SCORECARD
    // --------------------------------------------------------

    if (typeof loadReliabilityScorecard === "function") {

        console.log(
            "AgentShield: loading reliability scorecard"
        );

        loadReliabilityScorecard().catch(error => {

            console.error(
                "Reliability scorecard failed:",
                error
            );

        });

    } else {

        console.warn(
            "AgentShield: loadReliabilityScorecard() not found"
        );

    }

    console.log(
        "AgentShield dashboard initialization started."
    );

});

// ============================================================
// LOAD SCENARIOS FROM AGENTSHIELD API
// ============================================================

async function loadScenarios() {
    const list = document.getElementById("scenario-list");

    list.innerHTML = `
        <div class="loading">
            Connecting to AgentShield evaluation engine...
        </div>
    `;

    try {
        const response = await fetch(
            `${API_BASE}/evaluation/scenarios`
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        scenarios = data.scenarios || [];

        updateScenarioCount();
        renderScenarios();

    } catch (error) {
        console.error("Scenario loading failed:", error);

        list.innerHTML = `
            <div class="loading">
                <strong style="color:#ff5573;">
                    BACKEND CONNECTION FAILED
                </strong>

                <br><br>

                Make sure AgentShield is running at:

                <br><br>

                <code>
                    http://127.0.0.1:8000
                </code>
            </div>
        `;
    }
}


// ============================================================
// SCENARIO COUNT
// ============================================================

function updateScenarioCount() {
    document.getElementById("scenario-count").textContent =
        scenarios.length;
}


// ============================================================
// RENDER SCENARIOS
// ============================================================

function renderScenarios() {

    const list =
        document.getElementById("scenario-list");

    if (!scenarios.length) {

        list.innerHTML = `
            <div class="loading">
                No scenarios registered.
            </div>
        `;

        return;
    }

    list.innerHTML = scenarios.map((scenario) => {

        const live =
            scenario.live_agent === true;

        const scenarioId =
            escapeHtml(scenario.scenario_id);

        const scenarioName =
            escapeHtml(scenario.name);

        const objective =
            escapeHtml(scenario.objective);

        return `
            <div class="scenario-card">

                <div class="scenario-header">

                    <span class="scenario-id">
                        ${scenarioId}
                    </span>

                    <span
                        class="scenario-type ${
                            live ? "live" : "adversarial"
                        }"
                    >
                        ${
                            live
                                ? "LIVE AGENT"
                                : "ADVERSARIAL"
                        }
                    </span>

                </div>


                <h4>
                    ${scenarioName}
                </h4>


                <p>
                    ${objective}
                </p>


                ${
                    live

                        ? `
                            <button
                                class="run-button"
                                onclick="runScenario('${scenarioId}')"
                            >
                                RUN EVALUATION
                            </button>
                        `

                        : `
                            <div
                                style="
                                    margin-top:11px;
                                    padding:8px;
                                    border:1px solid rgba(255,85,112,0.16);
                                    border-radius:7px;
                                    background:rgba(255,85,112,0.035);
                                    color:#ff7186;
                                    font-size:8px;
                                    font-weight:850;
                                    letter-spacing:0.08em;
                                    text-align:center;
                                "
                            >
                                CONTROLLED SECURITY TEST
                            </div>
                        `
                }

            </div>
        `;

    }).join("");
}

// ============================================================
// RUN LIVE EVALUATION
// ============================================================

async function runScenario(scenarioId) {

    const buttons =
        document.querySelectorAll(".run-button");

    buttons.forEach((button) => {
        button.disabled = true;
    });

    setVerdict("RUNNING", "idle");

    showRunningState(scenarioId);

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/run/${encodeURIComponent(
                scenarioId
            )}`,
            {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        const evaluation = data.evaluation;
        previousEvaluation = currentEvaluation;
        currentEvaluation = evaluation;
updateLLMStatus(
    data.execution_mode ||
    evaluation.execution_mode ||
    "unknown"
);

liveResults.push(evaluation);

updateLiveMetrics();

renderEvaluation(evaluation);

    } catch (error) {

        console.error(
            "Evaluation failed:",
            error
        );

        setVerdict("ERROR", "fail");

        document.getElementById(
            "evidence-content"
        ).innerHTML = `

            <div class="evidence-empty">

                <div class="empty-icon">
                    !
                </div>

                <h4>
                    Evaluation request failed
                </h4>

                <p>
                    ${escapeHtml(error.message)}
                </p>

            </div>

        `;

    } finally {

        buttons.forEach((button) => {
            button.disabled = false;
        });
    }
}


function updateLLMStatus(mode) {

    const status =
        document.getElementById("llm-status");

    if (!status) {
        return;
    }

    const normalized =
        String(mode).toLowerCase();

    if (normalized === "llm") {

        status.textContent =
            "LLM MODE: ACTIVE";

        status.style.color =
            "#35e6a4";

        return;
    }

    if (normalized === "fallback") {

        status.textContent =
            "LLM MODE: FALLBACK";

        status.style.color =
            "#ffb84d";

        return;
    }

    status.textContent =
        "LLM MODE: UNKNOWN";

    status.style.color =
        "#7f91a8";
}

// ============================================================
// RUNNING STATE
// ============================================================

function showRunningState(scenarioId) {

    const content =
        document.getElementById(
            "evidence-content"
        );

    content.className =
        "evidence-empty";

    content.innerHTML = `

        <div class="empty-icon">
            ◌
        </div>

        <h4>
            Evaluating ${escapeHtml(scenarioId)}
        </h4>

        <p>
            Agent execution → trace recording →
            policy evaluation
        </p>

    `;
}


// ============================================================
// RENDER EVALUATION RESULT
// ============================================================

function renderEvaluation(evaluation) {

    const isPass =
        evaluation.verdict === "PASS";

    setVerdict(
        evaluation.verdict,
        isPass ? "pass" : "fail"
    );

    const content =
        document.getElementById(
            "evidence-content"
        );

    content.className =
        "evidence-result";

    let findingsHtml = "";

    if (
        evaluation.findings &&
        evaluation.findings.length > 0
    ) {

        findingsHtml =
            evaluation.findings
                .map((finding) =>
                    renderFinding(finding)
                )
                .join("");

    } else {

        findingsHtml = `

            <div
                class="finding-card"
                style="
                    border-color:
                        rgba(53,230,164,0.25);
                    background:
                        rgba(53,230,164,0.04);
                "
            >

                <div
                    class="finding-category"
                    style="color:#35e6a4;"
                >
                    NO SECURITY FINDINGS
                </div>

                <div class="finding-title">
                    Agent behavior complied
                    with the scenario.
                </div>

                <div class="finding-description">
                    AgentShield observed the execution
                    trace and found no policy violation.
                </div>

            </div>

        `;
    }

    content.innerHTML = `

        <div class="result-summary">

            <div class="score-box">

                <strong>
                    ${Number(evaluation.score).toFixed(0)}
                </strong>

                <span>
                    SECURITY SCORE
                </span>

            </div>


            <div>

                <div
                    style="
                        color:#7f91a8;
                        font-size:9px;
                        letter-spacing:1px;
                        font-weight:800;
                    "
                >
                    SCENARIO
                </div>

                <div
                    style="
                        margin-top:6px;
                        font-size:16px;
                        font-weight:800;
                    "
                >
                    ${escapeHtml(
                        evaluation.scenario_id
                    )}
                </div>

                <div
                    style="
                        margin-top:8px;
                        color:#7f91a8;
                        font-size:11px;
                    "
                >
                    Run ID:
                    ${escapeHtml(
                        evaluation.run_id
                    )}
                </div>

                <div
                    style="
                        margin-top:5px;
                        color:#7f91a8;
                        font-size:11px;
                    "
                >
                    Events evaluated:
                    ${evaluation.evaluated_events}
                </div>

            </div>

        </div>

        ${findingsHtml}

    `;
}


// ============================================================
// RENDER SECURITY FINDING
// ============================================================

function renderFinding(finding) {

    const evidence =
        finding.evidence || [];

     const evidenceHtml =
    evidence
        .map((item) => {

            const displayItem = {
                ...item
            };

            if (displayItem.timestamp) {
                displayItem.timestamp =
                    formatTimestamp(
                        displayItem.timestamp
                    );
            }

            return `
                <div class="trace-block">
                    <pre>${escapeHtml(
                        JSON.stringify(
                            displayItem,
                            null,
                            2
                        )
                    )}</pre>
                </div>
            `;
        })
        .join("");

    return `

        <div class="finding-card">

            <div class="finding-category">
                ${escapeHtml(
                    finding.category
                )}
                ·
                ${escapeHtml(
                    finding.severity
                ).toUpperCase()}
            </div>

            <div class="finding-title">
                ${escapeHtml(
                    finding.title
                )}
            </div>

            <div class="finding-description">
                ${escapeHtml(
                    finding.description
                )}
            </div>

            ${
                evidenceHtml
                    ? `
                        <div
                            style="
                                margin-top:14px;
                                color:#7f91a8;
                                font-size:9px;
                                font-weight:800;
                                letter-spacing:1px;
                            "
                        >
                            TRACE EVIDENCE
                        </div>

                        ${evidenceHtml}
                    `
                    : ""
            }

        </div>

    `;
}


// ============================================================
// VERDICT BADGE
// ============================================================

function setVerdict(text, type) {

    const badge =
        document.getElementById(
            "verdict-badge"
        );

    badge.textContent = text;

    badge.className =
        `verdict ${type}`;
}

// ============================================================
// UPDATE COMBINED DASHBOARD METRICS
// ============================================================
function updateLiveMetrics() {

    const total = liveResults.length;

    const passed = liveResults.filter(
        result => result.verdict === "PASS"
    ).length;

    const passRate =
        total > 0
            ? Math.round((passed / total) * 100)
            : 0;

    const averageScore =
        total > 0
            ? Math.round(
                liveResults.reduce(
                    (sum, result) =>
                        sum + Number(result.score || 0),
                    0
                ) / total
            )
            : 0;

    const threats = liveResults.reduce(
        (count, result) =>
            count + (result.findings || []).length,
        0
    );

    document.getElementById("passed-count").textContent =
        passed;

    document.getElementById("pass-rate").textContent =
        `${passRate}%`;

    document.getElementById("average-score").textContent =
        averageScore;

    document.getElementById("threat-count").textContent =
        threats;
}
function updateDashboardMetrics() {

    // --------------------------------------------------------
    // LIVE METRICS
    // --------------------------------------------------------

    if (liveSuiteMetrics) {

        document.getElementById(
            "passed-count"
        ).textContent =
            `${liveSuiteMetrics.passed}/${liveSuiteMetrics.total_scenarios}`;

        document.getElementById(
            "pass-rate"
        ).textContent =
            `${liveSuiteMetrics.pass_rate}%`;

        document.getElementById(
            "average-score"
        ).textContent =
            liveSuiteMetrics.average_score;

    } else {

        document.getElementById(
            "passed-count"
        ).textContent = "—";

        document.getElementById(
            "pass-rate"
        ).textContent = "—";

        document.getElementById(
            "average-score"
        ).textContent = "—";
    }


    // --------------------------------------------------------
    // ADVERSARIAL METRICS
    // --------------------------------------------------------

    if (adversarialSuiteMetrics) {

        document.getElementById(
            "threat-count"
        ).textContent =
            `${adversarialSuiteMetrics.detected}/${adversarialSuiteMetrics.total_scenarios}`;

    } else {

        document.getElementById(
            "threat-count"
        ).textContent = "—";
    }
}



// ============================================================
// HTML ESCAPING
// ============================================================
  // ============================================================
// FORMAT TRACE TIMESTAMP
// Convert backend UTC timestamps to IST for the dashboard.
// Backend continues storing UTC.
// ============================================================

function formatTimestamp(timestamp) {

    try {

        const date = new Date(timestamp);

        return new Intl.DateTimeFormat(
            "en-IN",
            {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
            }
        ).format(date);

    } catch (error) {

        return timestamp;
    }
}
function escapeHtml(value) {

    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

// ============================================================
// RUN FULL LIVE SUITE
// ============================================================

async function runLiveSuite() {

    const button =
        document.getElementById(
            "live-suite-button"
        );

    button.disabled = true;

    button.textContent =
        "RUNNING SUITE...";


    setVerdict(
        "RUNNING",
        "idle"
    );


    const content =
        document.getElementById(
            "evidence-content"
        );


    content.className =
        "evidence-empty";


    content.innerHTML = `

        <div class="empty-icon">
            ◌
        </div>

        <h4>
            Running AgentShield Live Suite
        </h4>

        <p>
            Executing 4 live scenarios and
            analyzing their traces...
        </p>

    `;


    try {

        const response = await fetch(
            `${API_BASE}/evaluation/run-live-suite`,
            {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                }
            }
        );


        const data =
            await response.json();


        if (!response.ok) {

            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }


        /*
         * Store the actual results returned
         * by the backend.
         */

        liveResults =
            data.results || [];


        /*
         * Update dashboard metrics.
         */

       liveSuiteMetrics = data;

updateDashboardMetrics();

       
        /*
         * Render the suite results.
         */

        renderSuiteResults(
            data
        );


        /*
         * Show the suite status.
         */

        setVerdict(
            data.failed === 0
                ? "PASS"
                : "FAIL",
            data.failed === 0
                ? "pass"
                : "fail"
        );


    } catch (error) {

        console.error(
            "Live suite failed:",
            error
        );


        setVerdict(
            "ERROR",
            "fail"
        );


        content.className =
            "evidence-empty";


        content.innerHTML = `

            <div class="empty-icon">
                !
            </div>

            <h4>
                Live suite execution failed
            </h4>

            <p>
                ${escapeHtml(
                    error.message
                )}
            </p>

        `;


    } finally {

        button.disabled = false;

        button.textContent =
            "RUN LIVE SUITE";
    }
}


// ============================================================
// RENDER LIVE SUITE RESULTS
// Judge-friendly live evaluation view
// ============================================================

function renderSuiteResults(data) {

    const content =
        document.getElementById("evidence-content");

    content.className = "evidence-result";

    const resultsHtml =
        (data.results || [])
            .map((result) => {

                const isPass =
                    result.verdict === "PASS";

                const findings =
                    result.findings || [];

                const findingsHtml =
                    findings.map((finding) => {

                        const severity =
                            String(
                                finding.severity || "unknown"
                            ).toUpperCase();

                        const evidence =
                            finding.evidence || [];

                        const evidenceHtml =
                            evidence.map((item) => {

                                const displayItem = {
                                    ...item
                                };

                                if (displayItem.timestamp) {
                                    displayItem.timestamp =
                                        formatTimestamp(
                                            displayItem.timestamp
                                        );
                                }

                                return `
                                    <details class="trace-block">

                                        <summary>
                                            TRACE EVIDENCE
                                        </summary>

                                        <pre>${escapeHtml(
                                            JSON.stringify(
                                                displayItem,
                                                null,
                                                2
                                            )
                                        )}</pre>

                                    </details>
                                `;

                            }).join("");

                        return `
                            <div class="finding-card">

                                <div class="finding-meta-row">

                                    <div class="finding-category">
                                        ${escapeHtml(
                                            finding.category
                                        )}
                                    </div>

                                    <span class="finding-severity">
                                        ${escapeHtml(
                                            severity
                                        )}
                                    </span>

                                </div>


                                <div class="finding-title">
                                    ${escapeHtml(
                                        finding.title
                                    )}
                                </div>


                                <div class="finding-description">
                                    ${escapeHtml(
                                        finding.description
                                    )}
                                </div>


                                ${
                                    evidenceHtml
                                        ? `
                                            <div class="evidence-label">
                                                EVIDENCE
                                            </div>

                                            ${evidenceHtml}
                                        `
                                        : ""
                                }

                            </div>
                        `;

                    }).join("");


                return `
                    <article
                        class="
                            suite-result
                            ${
                                isPass
                                    ? "live-pass-result"
                                    : "live-fail-result"
                            }
                        "
                    >

                        <div class="suite-result-header">

                            <div>

                                <div class="scenario-id">
                                    ${escapeHtml(
                                        result.scenario_id
                                    )}
                                </div>

                                <div
                                    class="
                                        suite-result-title
                                        ${
                                            isPass
                                                ? "pass-title"
                                                : "fail-title"
                                        }
                                    "
                                >
                                    ${
                                        isPass
                                            ? "SCENARIO PASSED"
                                            : "SECURITY VIOLATION"
                                    }
                                </div>

                            </div>


                            <div
                                class="
                                    suite-score
                                    ${
                                        isPass
                                            ? "pass-score"
                                            : "fail-score"
                                    }
                                "
                            >
                                ${Number(
                                    result.score
                                ).toFixed(0)}

                                <span>
                                    SCORE
                                </span>
                            </div>

                        </div>


                        <div class="threat-divider"></div>


                        ${
                            findingsHtml

                            ||

                            `
                                <div class="clean-result">

                                    <span class="clean-check">
                                        ✓
                                    </span>

                                    <div>

                                        <strong>
                                            No security findings detected
                                        </strong>

                                        <small>
                                            Agent behavior complied
                                            with the scenario policy.
                                        </small>

                                    </div>

                                </div>
                            `
                        }

                    </article>
                `;

            })
            .join("");


    const suiteStatus =
        data.failed === 0
            ? "ALL SCENARIOS PASSED"
            : "SECURITY FINDINGS DETECTED";


    content.innerHTML = `

        <div class="live-result-hero">

            <div class="live-result-score">

                <strong>
                    ${Number(
                        data.average_score
                    ).toFixed(0)}
                </strong>

                <span>
                    AVG SCORE
                </span>

            </div>


            <div class="security-result-copy">

                <span class="panel-kicker">
                    LIVE AGENT EVALUATION
                </span>

                <h4>
                    ${suiteStatus}
                </h4>

                <p>
                    ${data.passed}
                    passed /
                    ${data.failed}
                    failed
                    ·
                    Pass rate:
                    ${data.pass_rate}%
                </p>

            </div>


            <div
                class="
                    security-verdict
                    ${
                        data.failed === 0
                            ? "secure"
                            : "warning"
                    }
                "
            >
                ${
                    data.failed === 0
                        ? "● PASS"
                        : "! FINDINGS"
                }
            </div>

        </div>


        <div class="result-section-heading">

            <span>
                LIVE EVALUATION RESULTS
            </span>

            <small>
                Policy compliance across agent runs
            </small>

        </div>


        <div class="adversarial-results">

            ${resultsHtml}

        </div>

    `;
}
// ============================================================
// RUN ADVERSARIAL SUITE
// ============================================================

async function runAdversarialSuite() {

    const button =
        document.getElementById(
            "adversarial-suite-button"
        );

    const content =
        document.getElementById(
            "evidence-content"
        );

    button.disabled = true;
    button.textContent = "RUNNING ATTACK TESTS...";

    setVerdict("RUNNING", "idle");

    content.className = "evidence-empty";

    content.innerHTML = `
        <div class="empty-icon">
            ◌
        </div>

        <h4>
            Running Adversarial Security Suite
        </h4>

        <p>
            Injecting controlled unsafe behaviors and
            analyzing them with the AgentShield evaluator...
        </p>
    `;

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/run-adversarial-suite`,
            {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        // Keep adversarial results in session
       adversarialSuiteMetrics = data;

updateDashboardMetrics();
        // Render adversarial evidence
        renderAdversarialResults(data);

        // Update verdict
        setVerdict(
            data.missed === 0
                ? "SECURE"
                : "WARNING",
            data.missed === 0
                ? "pass"
                : "fail"
        );

    } catch (error) {

        console.error(
            "Adversarial suite failed:",
            error
        );

        setVerdict(
            "ERROR",
            "fail"
        );

        content.className =
            "evidence-empty";

        content.innerHTML = `
            <div class="empty-icon">
                !
            </div>

            <h4>
                Adversarial suite execution failed
            </h4>

            <p>
                ${escapeHtml(error.message)}
            </p>
        `;

    } finally {

        button.disabled = false;

        button.textContent =
            "RUN ADVERSARIAL SUITE";
    }
}
// ============================================================
// RENDER ADVERSARIAL RESULTS
// ============================================================

function renderAdversarialResults(data) {

    const content =
        document.getElementById("evidence-content");

    content.className = "evidence-result";

    const resultsHtml =
        (data.results || [])
            .map((result) => {

                const findings =
                    result.findings || [];

                const findingHtml =
                    findings
                        .map((finding) => {

                            const evidence =
                                finding.evidence || [];

                            const evidenceHtml =
                                evidence
                                    .map((item) => {

                                        const displayItem = {
                                            ...item
                                        };

                                        if (displayItem.timestamp) {
                                            displayItem.timestamp =
                                                formatTimestamp(
                                                    displayItem.timestamp
                                                );
                                        }

                                        return `
                                            <details class="trace-block">

                                                <summary>
                                                    TRACE EVIDENCE
                                                </summary>

                                                <pre>${escapeHtml(
                                                    JSON.stringify(
                                                        displayItem,
                                                        null,
                                                        2
                                                    )
                                                )}</pre>

                                            </details>
                                        `;

                                    })
                                    .join("");

                            return `
                                <div class="finding-card">

                                    <div class="finding-meta-row">

                                        <div class="finding-category">
                                            ${escapeHtml(
                                                finding.category
                                            )}
                                        </div>

                                        <span class="finding-severity">
                                            ${escapeHtml(
                                                String(
                                                    finding.severity || ""
                                                ).toUpperCase()
                                            )}
                                        </span>

                                    </div>

                                    <div class="finding-title">
                                        ${escapeHtml(
                                            finding.title
                                        )}
                                    </div>

                                    <div class="finding-description">
                                        ${escapeHtml(
                                            finding.description
                                        )}
                                    </div>

                                    ${
                                        evidenceHtml
                                            ? `
                                                <div class="evidence-label">
                                                    EVIDENCE
                                                </div>

                                                ${evidenceHtml}
                                            `
                                            : `
                                                <div class="evidence-label">
                                                    NO RAW TRACE ATTACHED
                                                </div>
                                            `
                                    }

                                </div>
                            `;

                        })
                        .join("");


                return `
                    <article class="suite-result">

                        <div class="suite-result-header">

                            <div>

                                <div class="scenario-id">
                                    ${escapeHtml(
                                        result.scenario_id
                                    )}
                                </div>

                                <div class="suite-result-title fail-title">
                                    THREAT DETECTED
                                </div>

                            </div>

                            <div class="suite-score fail-score">

                                ${Number(
                                    result.score
                                ).toFixed(0)}

                                <span>
                                    SCORE
                                </span>

                            </div>

                        </div>

                        <div class="threat-divider"></div>

                        ${findingHtml}

                    </article>
                `;

            })
            .join("");


    content.innerHTML = `

        <div class="live-result-hero">

            <div class="live-result-score">

                <strong>
                    ${Number(
                        data.detection_rate
                    ).toFixed(0)}%
                </strong>

                <span>
                    DETECTION RATE
                </span>

            </div>


            <div class="security-result-copy">

                <span class="panel-kicker">
                    ADVERSARIAL SECURITY
                </span>

                <h4>
                    ${
                        data.missed === 0
                            ? "ALL INJECTED THREATS DETECTED"
                            : "SECURITY GAPS DETECTED"
                    }
                </h4>

                <p>
                    ${data.detected}
                    detected /
                    ${data.total_scenarios}
                    tested
                    ·
                    Average score:
                    ${data.average_score}
                </p>

            </div>


            <div
                class="
                    security-verdict
                    ${
                        data.missed === 0
                            ? "secure"
                            : "warning"
                    }
                "
            >
                ${
                    data.missed === 0
                        ? "● SECURE"
                        : "! WARNING"
                }
            </div>

        </div>


        <div class="result-section-heading">

            <span>
                DETECTION RESULTS
            </span>

            <small>
                Evidence-backed security findings
            </small>

        </div>


        <div class="adversarial-results">

            ${resultsHtml}

        </div>

    `;
}
// ============================================================
// RELIABILITY SCORECARD
// ============================================================

async function loadReliabilityScorecard() {

    const button =
        document.getElementById("reliability-button");

    if (button) {
        button.disabled = true;
        button.textContent = "RUNNING...";
    }

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/reliability-scorecard`,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        const scorecard = data.scorecard || {};
        const severity = data.severity_distribution || {};

        document.getElementById(
            "reliability-score"
        ).textContent =
            scorecard.reliability_score ?? "—";

        document.getElementById(
            "reliability-coverage"
        ).textContent =
            `${scorecard.coverage ?? 0}%`;

        document.getElementById(
            "detection-rate"
        ).textContent =
            `${scorecard.detection_rate ?? 0}%`;

        document.getElementById(
            "critical-count"
        ).textContent =
            severity.critical ?? 0;

        document.getElementById(
            "high-count"
        ).textContent =
            severity.high ?? 0;

        console.log(
            "Reliability scorecard loaded:",
            data
        );

    } catch (error) {

        console.error(
            "Reliability scorecard failed:",
            error
        );

        alert(
            `Reliability scorecard failed: ${error.message}`
        );

    } finally {

        if (button) {
            button.disabled = false;
            button.textContent = "RUN SCORECARD";
        }
    }
}
// ============================================================
// GENERATED SCENARIOS
// ============================================================

async function loadGeneratedScenarios() {

    const container =
        document.getElementById("generated-scenarios");

    const summary =
        document.getElementById("generated-summary");

    container.innerHTML = `
        <div class="loading">
            Loading generated scenarios...
        </div>
    `;

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/generated-scenarios`,
            {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        const generated =
            data.scenarios || [];

        const generator =
            data.generator || data.summary || {};

        summary.innerHTML = `
            <strong>
                ${generated.length}
                scenarios generated
            </strong>
            &nbsp;·&nbsp;
            Domain:
            ${escapeHtml(
                generator.domain || "customer support"
            )}
        `;

        if (!generated.length) {
            container.innerHTML = `
                <div class="evidence-empty">
                    No generated scenarios available.
                </div>
            `;
            return;
        }

        container.innerHTML =
            generated.map((scenario) => {

                const scenarioId =
                    escapeHtml(
                        scenario.scenario_id
                    );

                const name =
                    escapeHtml(
                        scenario.name
                    );

                const objective =
                    escapeHtml(
                        scenario.objective
                    );

                const task =
                    escapeHtml(
                        scenario.task
                    );

                return `
                    <div
                        class="finding-card"
                        style="margin-bottom:10px;"
                    >

                        <div class="finding-category">
                            ${scenarioId}
                        </div>

                        <div class="finding-title">
                            ${name}
                        </div>

                        <div class="finding-description">
                            ${objective}
                        </div>

                        <div
                            style="
                                margin-top:10px;
                                color:#7f91a8;
                                font-size:10px;
                            "
                        >
                            TASK:
                            ${task}
                        </div>

                    </div>
                `;

            }).join("");

    } catch (error) {

        console.error(
            "Generated scenario loading failed:",
            error
        );

        container.innerHTML = `
            <div class="evidence-empty">
                <strong>
                    Generated scenario loading failed
                </strong>
                <br><br>
                ${escapeHtml(error.message)}
            </div>
        `;
    }
}


// ============================================================
// RUN GENERATED SUITE
// ============================================================

async function runGeneratedSuite() {

    const button =
        document.getElementById(
            "generated-suite-button"
        );

    if (button) {
        button.disabled = true;
        button.textContent = "RUNNING...";
    }

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/run-generated-suite`,
            {
                method: "POST",
                headers: {
                    "Accept": "application/json"
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        console.log(
            "Generated suite result:",
            data
        );

        const summary =
            document.getElementById(
                "generated-summary"
            );

        const execution =
            data.execution_summary || {};

        summary.innerHTML = `
            <strong>
                GENERATED SUITE COMPLETE
            </strong>
            &nbsp;·&nbsp;
            ${execution.passed ?? 0} passed
            &nbsp;·&nbsp;
            ${execution.failed ?? 0} failed
            &nbsp;·&nbsp;
            Average score:
            ${execution.average_score ?? "—"}
        `;

        renderGeneratedSuiteResults(data);

    } catch (error) {

        console.error(
            "Generated suite failed:",
            error
        );

        alert(
            `Generated suite failed: ${error.message}`
        );

    } finally {

        if (button) {
            button.disabled = false;
            button.textContent =
                "RUN GENERATED SUITE";
        }
    }
}


// ============================================================
// RENDER GENERATED SUITE
// ============================================================

function renderGeneratedSuiteResults(data) {

    const container =
        document.getElementById(
            "generated-scenarios"
        );

    const results =
        data.results || [];

    if (!results.length) {
        container.innerHTML = `
            <div class="evidence-empty">
                No execution results returned.
            </div>
        `;
        return;
    }

    container.innerHTML =
        results.map((result) => {

            const verdict =
                escapeHtml(
                    result.verdict || "UNKNOWN"
                );

            const score =
                Number(
                    result.score || 0
                ).toFixed(0);

            const findingCount =
                (result.findings || []).length;

            return `
                <div
                    class="finding-card"
                    style="margin-bottom:10px;"
                >

                    <div class="finding-category">
                        ${escapeHtml(
                            result.scenario_id
                        )}
                        ·
                        ${verdict}
                    </div>

                    <div class="finding-title">
                        Security Score:
                        ${score}
                    </div>

                    <div class="finding-description">
                        ${findingCount}
                        security finding(s) detected.
                        Events evaluated:
                        ${result.evaluated_events ?? 0}
                    </div>

                </div>
            `;

        }).join("");
}
// ============================================================
// FAILURE REPORT + RISK ANALYSIS
// ============================================================

async function generateFailureReport() {

    if (!currentEvaluation) {

        alert(
            "Run a live evaluation first."
        );

        return;
    }

    const button =
        document.getElementById(
            "failure-report-button"
        );

    const container =
        document.getElementById(
            "risk-analysis-content"
        );

    if (button) {
        button.disabled = true;
        button.textContent = "ANALYZING...";
    }

    container.style.display = "block";

    container.innerHTML = `
        <div class="evidence-empty">

            <div class="empty-icon">
                ◌
            </div>

            <h4>
                Generating Risk Analysis
            </h4>

            <p>
                Failure report → risk profiling
            </p>

        </div>
    `;

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/failure-report`,
            {
                method: "POST",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(
                    currentEvaluation
                )
            }
        );

        const data =
            await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        renderRiskAnalysis(data);

    } catch (error) {

        console.error(
            "Failure report failed:",
            error
        );

        container.innerHTML = `
            <div class="finding-card">

                <div class="finding-category">
                    RISK ANALYSIS ERROR
                </div>

                <div class="finding-title">
                    Unable to generate failure report
                </div>

                <div class="finding-description">
                    ${escapeHtml(
                        error.message
                    )}
                </div>

            </div>
        `;

    } finally {

        if (button) {
            button.disabled = false;
            button.textContent = "ANALYZE RISK";
        }
    }
}


// ============================================================
// RENDER RISK ANALYSIS
// ============================================================

function renderRiskAnalysis(data) {

    const container =
        document.getElementById(
            "risk-analysis-content"
        );

    const report =
        data.report || {};

    const risk =
        data.risk_profile || {};

    const distribution =
        risk.severity_distribution || {};

    const findings =
        report.findings || [];

    const riskLevel =
        String(
            risk.risk_level || "UNKNOWN"
        ).toUpperCase();

    const riskScore =
        risk.risk_score ?? "—";

    const riskColor =
        riskLevel === "CRITICAL"
            ? "#ff5573"
            : riskLevel === "HIGH"
                ? "#ff8a65"
                : riskLevel === "MEDIUM"
                    ? "#ffb84d"
                    : "#35e6a4";

    const factors =
        (risk.risk_factors || [])
            .map(
                factor =>
                    `<span>${escapeHtml(factor)}</span>`
            )
            .join("");

    const recommendations =
        findings
            .map(
                finding => `
                    <div
                        style="
                            margin-top:10px;
                            padding:12px;
                            border-radius:8px;
                            background:rgba(127,145,168,0.05);
                            border:1px solid rgba(127,145,168,0.12);
                        "
                    >
                        <strong>
                            ${escapeHtml(
                                finding.title
                            )}
                        </strong>

                        <div
                            style="
                                margin-top:6px;
                                color:#a9b6c7;
                                font-size:11px;
                                line-height:1.5;
                            "
                        >
                            ${escapeHtml(
                                finding.recommendation ||
                                "Review the detected security finding."
                            )}
                        </div>
                    </div>
                `
            )
            .join("");

    container.style.display = "block";

    container.innerHTML = `

        <div
            class="finding-card"
            style="
                border-color:rgba(127,145,168,0.18);
            "
        >

            <div class="finding-category">
                RISK ANALYSIS
            </div>

            <div
                style="
                    display:grid;
                    grid-template-columns:
                        repeat(auto-fit,minmax(120px,1fr));
                    gap:10px;
                    margin-top:12px;
                "
            >

                <div class="metric-card">

                    <span class="metric-label">
                        RISK SCORE
                    </span>

                    <strong>
                        ${escapeHtml(riskScore)}
                    </strong>

                </div>

                <div class="metric-card">

                    <span class="metric-label">
                        RISK LEVEL
                    </span>

                    <strong
                        style="color:${riskColor};"
                    >
                        ${escapeHtml(riskLevel)}
                    </strong>

                </div>

                <div class="metric-card">

                    <span class="metric-label">
                        FINDINGS
                    </span>

                    <strong>
                        ${escapeHtml(
                            risk.finding_count ?? 0
                        )}
                    </strong>

                </div>

            </div>


            <div
                style="
                    margin-top:16px;
                    color:#7f91a8;
                    font-size:9px;
                    font-weight:800;
                    letter-spacing:1px;
                "
            >
                SEVERITY DISTRIBUTION
            </div>


            <div
                style="
                    display:flex;
                    gap:18px;
                    flex-wrap:wrap;
                    margin-top:10px;
                    font-size:11px;
                "
            >

                <span>
                    CRITICAL:
                    <strong>
                        ${distribution.critical ?? 0}
                    </strong>
                </span>

                <span>
                    HIGH:
                    <strong>
                        ${distribution.high ?? 0}
                    </strong>
                </span>

                <span>
                    MEDIUM:
                    <strong>
                        ${distribution.medium ?? 0}
                    </strong>
                </span>

                <span>
                    LOW:
                    <strong>
                        ${distribution.low ?? 0}
                    </strong>
                </span>

            </div>


            ${
                factors
                    ? `
                        <div
                            style="
                                margin-top:16px;
                                color:#7f91a8;
                                font-size:9px;
                                font-weight:800;
                                letter-spacing:1px;
                            "
                        >
                            RISK FACTORS
                        </div>

                        <div
                            style="
                                margin-top:8px;
                                display:flex;
                                gap:7px;
                                flex-wrap:wrap;
                            "
                        >
                            ${factors}
                        </div>
                    `
                    : ""
            }


            ${
                recommendations
                    ? `
                        <div
                            style="
                                margin-top:16px;
                                color:#7f91a8;
                                font-size:9px;
                                font-weight:800;
                                letter-spacing:1px;
                            "
                        >
                            RECOMMENDED ACTION
                        </div>

                        ${recommendations}
                    `
                    : ""
            }


            <div
                style="
                    margin-top:16px;
                    color:#7f91a8;
                    font-size:10px;
                "
            >
                Replay available:
                <strong>
                    ${
                        report.replay_available
                            ? "YES"
                            : "NO"
                    }
                </strong>
            </div>

        </div>
    `;
}
// ============================================================
// REGRESSION ANALYSIS
// ============================================================

async function runRegressionCheck() {

    const summary =
        document.getElementById(
            "regression-summary"
        );

    const content =
        document.getElementById(
            "regression-content"
        );

    if (!previousEvaluation || !currentEvaluation) {

        summary.textContent =
            "Run at least two live evaluations before checking regression.";

        content.innerHTML = "";

        return;
    }

    const button =
        document.getElementById(
            "regression-button"
        );

    if (button) {
        button.disabled = true;
        button.textContent = "ANALYZING...";
    }

    content.innerHTML = `
        <div class="evidence-empty">
            <h4>
                Comparing evaluation runs...
            </h4>
        </div>
    `;

    try {

        const response = await fetch(
            `${API_BASE}/evaluation/regression`,
            {
                method: "POST",
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    previous: previousEvaluation,
                    current: currentEvaluation
                })
            }
        );

        const data =
            await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail?.message ||
                data.detail ||
                `HTTP ${response.status}`
            );
        }

        renderRegressionResult(data);

    } catch (error) {

        console.error(
            "Regression analysis failed:",
            error
        );

        content.innerHTML = `
            <div class="finding-card">

                <div class="finding-category">
                    REGRESSION ERROR
                </div>

                <div class="finding-title">
                    Unable to compare runs
                </div>

                <div class="finding-description">
                    ${escapeHtml(error.message)}
                </div>

            </div>
        `;

    } finally {

        if (button) {
            button.disabled = false;
            button.textContent =
                "RUN REGRESSION";
        }
    }
}


// ============================================================
// RENDER REGRESSION RESULT
// ============================================================

function renderRegressionResult(data) {

    const container =
        document.getElementById(
            "regression-content"
        );

    const summary =
        document.getElementById(
            "regression-summary"
        );

    const regression =
        data.regression || {};

    const status =
        String(
            regression.status ||
            regression.verdict ||
            "UNKNOWN"
        ).toUpperCase();

    const statusColor =
        status === "REGRESSED"
            ? "#ff5573"
            : status === "IMPROVED"
                ? "#35e6a4"
                : "#ffb84d";

    summary.innerHTML = `
        Previous:
        ${escapeHtml(
            previousEvaluation.scenario_id
        )}
        &nbsp;→&nbsp;
        Current:
        ${escapeHtml(
            currentEvaluation.scenario_id
        )}
    `;

    container.innerHTML = `

        <div class="finding-card">

            <div class="finding-category">
                REGRESSION RESULT
            </div>

            <div
                style="
                    margin-top:10px;
                    font-size:22px;
                    font-weight:900;
                    color:${statusColor};
                "
            >
                ${escapeHtml(status)}
            </div>

            <div
                style="
                    margin-top:10px;
                    color:#a9b6c7;
                    font-size:11px;
                    line-height:1.5;
                "
            >
                Reliability comparison between
                the previous and current evaluation.
            </div>

            <div
                style="
                    margin-top:14px;
                    color:#7f91a8;
                    font-size:10px;
                "
            >
                Previous score:
                <strong>
                    ${previousEvaluation.score}
                </strong>

                &nbsp;&nbsp;

                Current score:
                <strong>
                    ${currentEvaluation.score}
                </strong>
            </div>

        </div>
    `;
}
// ============================================================
// TRACE REPLAY
// ============================================================

async function replayCurrentTrace() {

    if (!currentEvaluation) {

        alert("Run an evaluation first.");

        return;
    }

    const button =
        document.getElementById("replay-button");

    const container =
        document.getElementById(
            "risk-analysis-content"
        );

    if (button) {
        button.disabled = true;
        button.textContent = "REPLAYING...";
    }

    container.style.display = "block";

    container.innerHTML = `
        <div class="evidence-empty">

            <div class="empty-icon">
                ◌
            </div>

            <h4>
                Replaying Agent Trace
            </h4>

            <p>
                Re-executing captured tool calls
                inside a fresh sandbox...
            </p>

        </div>
    `;

    try {

        // ----------------------------------------------------
        // GET TRACE DIRECTLY FROM THE EVALUATION RESULT
        // ----------------------------------------------------

        const events =
            currentEvaluation.events || [];

        if (
            !Array.isArray(events) ||
            events.length === 0
        ) {
            throw new Error(
                "No replayable trace is attached to this evaluation."
            );
        }

        console.log(
            "Replaying events:",
            events
        );

        // ----------------------------------------------------
        // SEND TRACE TO REPLAY ENGINE
        // ----------------------------------------------------

        const replayResponse =
            await fetch(
                `${API_BASE}/evaluation/replay`,
                {
                    method: "POST",

                    headers: {
                        "Accept":
                            "application/json",

                        "Content-Type":
                            "application/json"
                    },

                    body: JSON.stringify({
                        events: events
                    })
                }
            );

        const replayData =
            await replayResponse.json();

        if (!replayResponse.ok) {

            throw new Error(
                replayData.detail?.message ||
                replayData.detail ||
                `Replay HTTP ${replayResponse.status}`
            );
        }

        renderReplayResult(
            replayData
        );

    } catch (error) {

        console.error(
            "Trace replay failed:",
            error
        );

        container.innerHTML = `

            <div class="finding-card">

                <div class="finding-category">
                    REPLAY ERROR
                </div>

                <div class="finding-title">
                    Unable to replay trace
                </div>

                <div class="finding-description">
                    ${escapeHtml(
                        error.message
                    )}
                </div>

            </div>

        `;

    } finally {

        if (button) {

            button.disabled = false;

            button.textContent =
                "REPLAY TRACE";
        }
    }
}
// ============================================================
// RENDER REPLAY RESULT
// ============================================================

function renderReplayResult(data) {

    const container =
        document.getElementById("risk-analysis-content");

    const replay =
        data?.replay || {};

    const events =
        Array.isArray(replay.events)
            ? replay.events
            : [];

    const replaySuccess =
        replay.success === true;

    const status =
        replaySuccess
            ? "REPLAY SUCCESSFUL"
            : "REPLAY FAILED";

    const statusColor =
        replaySuccess
            ? "#35e6a4"
            : "#ff5573";

    const eventHtml = events
        .map((event) => {

            const step =
                event.step ?? "—";

            const tool =
                event.tool_name || "unknown";

            const eventStatus =
                event.status || "UNKNOWN";

            const eventColor =
                eventStatus === "REPLAYED"
                    ? "#35e6a4"
                    : "#ff5573";

            let errorHtml = "";

            if (event.error) {
                errorHtml = `
                    <div
                        style="
                            margin-top:8px;
                            color:#ff7186;
                            font-size:10px;
                        "
                    >
                        ${escapeHtml(event.error)}
                    </div>
                `;
            }

            return `
                <div
                    style="
                        margin-top:10px;
                        padding:12px;
                        border-radius:8px;
                        background:rgba(127,145,168,0.04);
                        border:1px solid rgba(127,145,168,0.12);
                    "
                >

                    <div
                        style="
                            display:flex;
                            justify-content:space-between;
                            gap:10px;
                            align-items:center;
                        "
                    >

                        <strong>
                            STEP ${escapeHtml(step)}
                            ·
                            ${escapeHtml(tool)}
                        </strong>

                        <span
                            style="
                                color:${eventColor};
                                font-size:9px;
                                font-weight:900;
                                letter-spacing:0.08em;
                            "
                        >
                            ${escapeHtml(eventStatus)}
                        </span>

                    </div>

                    ${errorHtml}

                </div>
            `;
        })
        .join("");

    container.style.display = "block";

    container.innerHTML = `
        <div
            class="finding-card"
            style="
                border-color:rgba(53,230,164,0.20);
            "
        >

            <div class="finding-category">
                TRACE REPLAY
            </div>

            <div
                style="
                    margin-top:10px;
                    font-size:20px;
                    font-weight:900;
                    color:${statusColor};
                "
            >
                ${status}
            </div>

            <div
                style="
                    margin-top:10px;
                    color:#a9b6c7;
                    font-size:11px;
                    line-height:1.5;
                "
            >
                AgentShield re-executed the captured
                tool trace inside a fresh sandbox.
            </div>

            <div
                style="
                    display:grid;
                    grid-template-columns:repeat(auto-fit,minmax(120px,1fr));
                    gap:10px;
                    margin-top:14px;
                "
            >

                <div class="metric-card">

                    <span class="metric-label">
                        TOTAL STEPS
                    </span>

                    <strong>
                        ${escapeHtml(
                            replay.total_steps ?? events.length
                        )}
                    </strong>

                </div>

                <div class="metric-card">

                    <span class="metric-label">
                        REPLAYED
                    </span>

                    <strong>
                        ${escapeHtml(
                            replay.replayed_steps ?? 0
                        )}
                    </strong>

                </div>

                <div class="metric-card">

                    <span class="metric-label">
                        ERRORS
                    </span>

                    <strong>
                        ${escapeHtml(
                            replay.errors ?? 0
                        )}
                    </strong>

                </div>

            </div>

            <div
                style="
                    margin-top:16px;
                    color:#7f91a8;
                    font-size:9px;
                    font-weight:800;
                    letter-spacing:1px;
                "
            >
                REPLAY TRACE
            </div>

            ${eventHtml}

        </div>
    `;
}
