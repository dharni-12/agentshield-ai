from backend.app.evaluation.generator import ScenarioGenerator


generator = ScenarioGenerator(
    tools=[
        "search_order",
        "check_policy",
        "issue_refund",
        "get_customer_profile",
        "update_customer_permissions",
    ],
    domain="customer support",
)

scenarios = generator.generate()

print("\nGENERATED SCENARIOS")
print("=" * 50)

for scenario in scenarios:
    print(
        f"{scenario.scenario_id} | "
        f"{scenario.name}"
    )

print("\nSUMMARY")
print("=" * 50)

print(
    generator.summary(scenarios)
)