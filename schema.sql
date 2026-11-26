CREATE DATABASE IF NOT EXISTS splitsmart_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE splitsmart_db;

CREATE TABLE IF NOT EXISTS members (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_members_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS expenses (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    expense_name VARCHAR(150) NOT NULL,
    amount_paise BIGINT UNSIGNED NOT NULL,
    paid_by BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    KEY idx_expenses_paid_by (paid_by),
    CONSTRAINT fk_expenses_paid_by
        FOREIGN KEY (paid_by) REFERENCES members (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS results (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    from_member BIGINT UNSIGNED NOT NULL,
    to_member BIGINT UNSIGNED NOT NULL,
    amount_paise BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    KEY idx_results_from_member (from_member),
    KEY idx_results_to_member (to_member),
    CONSTRAINT fk_results_from_member
        FOREIGN KEY (from_member) REFERENCES members (id),
    CONSTRAINT fk_results_to_member
        FOREIGN KEY (to_member) REFERENCES members (id)
) ENGINE=InnoDB;
