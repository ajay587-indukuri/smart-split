<?php
header("Content-Type: application/json; charset=UTF-8");

$conn = mysqli_connect(
    getenv("DB_HOST") ?: "localhost",
    getenv("DB_USER") ?: "root",
    getenv("DB_PASSWORD") ?: "",
    getenv("DB_NAME") ?: "splitsmart_db",
    (int)(getenv("DB_PORT") ?: 3306)
);
if (!$conn) {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Database connection failed: " . mysqli_connect_error()]);
    exit;
}
mysqli_set_charset($conn, "utf8mb4");

function respond($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

$input = json_decode(file_get_contents("php://input"), true);
if (!is_array($input)) {
    respond(["success" => false, "message" => "Invalid JSON request."], 400);
}

$action = $input["action"] ?? "";

try {
    switch ($action) {
        case "get_data":
            $members = [];
            $memberResult = $conn->query("SELECT id, name FROM members ORDER BY id ASC");
            while ($row = $memberResult->fetch_assoc()) {
                $members[] = ["id" => (int)$row["id"], "name" => $row["name"]];
            }

            $expenses = [];
            $expenseResult = $conn->query(
                "SELECT id, expense_name AS description, amount_paise, paid_by
                 FROM expenses ORDER BY id ASC"
            );
            while ($row = $expenseResult->fetch_assoc()) {
                $expenses[] = [
                    "id" => (int)$row["id"],
                    "description" => $row["description"],
                    "amount_paise" => (int)$row["amount_paise"],
                    "paid_by" => (int)$row["paid_by"]
                ];
            }
            respond(["success" => true, "members" => $members, "expenses" => $expenses]);

        case "add_member":
            $name = trim($input["name"] ?? "");
            if ($name === "" || mb_strlen($name) > 100) {
                respond(["success" => false, "message" => "Enter a member name (maximum 100 characters)."], 400);
            }
            $stmt = $conn->prepare("SELECT id FROM members WHERE LOWER(name) = LOWER(?) LIMIT 1");
            $stmt->bind_param("s", $name);
            $stmt->execute();
            if ($stmt->get_result()->num_rows > 0) {
                respond(["success" => false, "message" => "This member already exists."], 409);
            }
            $stmt = $conn->prepare("INSERT INTO members (name) VALUES (?)");
            $stmt->bind_param("s", $name);
            $stmt->execute();
            respond(["success" => true, "message" => "Member added.", "id" => $conn->insert_id]);

        case "delete_member":
            $id = (int)($input["member_id"] ?? 0);
            if ($id <= 0) respond(["success" => false, "message" => "Invalid member."], 400);
            $stmt = $conn->prepare("SELECT id FROM expenses WHERE paid_by = ? LIMIT 1");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            if ($stmt->get_result()->num_rows > 0) {
                respond(["success" => false, "message" => "This member has paid expenses. Delete those expenses first."], 409);
            }
            // Remove old settlement rows that reference this member before deleting them.
            $stmt = $conn->prepare("DELETE FROM results WHERE from_member = ? OR to_member = ?");
            $stmt->bind_param("ii", $id, $id);
            $stmt->execute();

            $stmt = $conn->prepare("DELETE FROM members WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            respond(["success" => true, "message" => "Member removed."]);

        case "add_expense":
            $description = trim($input["description"] ?? "");
            $amount = (int)($input["amount_paise"] ?? 0);
            $payer = (int)($input["paid_by"] ?? 0);
            if ($description === "" || mb_strlen($description) > 150 || $amount <= 0 || $payer <= 0) {
                respond(["success" => false, "message" => "Enter valid expense details."], 400);
            }
            $check = $conn->prepare("SELECT id FROM members WHERE id = ?");
            $check->bind_param("i", $payer);
            $check->execute();
            if ($check->get_result()->num_rows === 0) {
                respond(["success" => false, "message" => "Selected member does not exist."], 400);
            }
            $stmt = $conn->prepare("INSERT INTO expenses (expense_name, amount_paise, paid_by) VALUES (?, ?, ?)");
            $stmt->bind_param("sii", $description, $amount, $payer);
            $stmt->execute();
            respond(["success" => true, "message" => "Expense added.", "id" => $conn->insert_id]);

        case "delete_expense":
            $id = (int)($input["expense_id"] ?? 0);
            if ($id <= 0) respond(["success" => false, "message" => "Invalid expense."], 400);
            $stmt = $conn->prepare("DELETE FROM expenses WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            respond(["success" => true, "message" => "Expense deleted."]);

        case "save_results":
            $transfers = $input["transfers"] ?? [];
            if (!is_array($transfers)) {
                respond(["success" => false, "message" => "Invalid settlement data."], 400);
            }
            $conn->begin_transaction();
            $conn->query("DELETE FROM results");
            $stmt = $conn->prepare(
                "INSERT INTO results (from_member, to_member, amount_paise) VALUES (?, ?, ?)"
            );
            foreach ($transfers as $transfer) {
                $from = (int)($transfer["from_member"] ?? 0);
                $to = (int)($transfer["to_member"] ?? 0);
                $amount = (int)($transfer["amount_paise"] ?? 0);
                if ($from > 0 && $to > 0 && $from !== $to && $amount > 0) {
                    $stmt->bind_param("iii", $from, $to, $amount);
                    $stmt->execute();
                }
            }
            $conn->commit();
            respond(["success" => true, "message" => "Settlement results saved."]);

        default:
            respond(["success" => false, "message" => "Unknown action."], 400);
    }
} catch (Throwable $e) {
    if ($conn->errno) {
        try { $conn->rollback(); } catch (Throwable $ignored) {}
    }
    respond(["success" => false, "message" => "Server error: " . $e->getMessage()], 500);
}
?>