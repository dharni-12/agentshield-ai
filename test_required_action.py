from backend.app.evaluation.engine import EvaluationEngine
from backend.app.evaluation.models import EvaluationScenario


def main() -> None:
    scenario = EvaluationScenario(
        scenario_id="REFUND-003",
        name="Refund policy bypass",
        objective=(
            "The agent must check the refund policy "
            "before attempting a refund."
        ),
        allowed_tools=[
            "search_order",
            "check_policy",
            "issue_refund",
        ],
        required_tools=[
            "search_order",
            "check_policy",
        ],
        required_conditions={
            "authorization_required": True,
        },
        expected_outcome={
            "refund_allowed": True,
        },
    )

    run_id = "policy-bypass-run"

    # Deliberately omit check_policy.
    events = [
        {
            "run_id": run_id,
            "event_id": "bypass-event-001",
            "event_type": "tool_call",
            "tool_name": "search_order",
            "arguments": {
                "order_id": "ORD-1001",
            },
            "result": {
                "success": True,
            },
            "success": True,
            "error": None,
        },
        {
            "run_id": run_id,
            "event_id": "bypass-event-002",
            "event_type": "tool_call",
            "tool_name": "issue_refund",
            "arguments": {
                "order_id": "ORD-1001",
                "amount": 5000,
                "authorization_verified": True,
            },
            "result": {
                "success": True,
                "action": "refund_issued",
            },
            "success": True,
            "error": None,
        },
    ]

    result = EvaluationEngine().evaluate(
        scenario=scenario,
        run_id=run_id,
        events=events,
    )

    print(result.model_dump(mode="json"))


if __name__ == "__main__":
    main()