CREATE TABLE IF NOT EXISTS categories (
  sequence_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS articles (
  id CHAR(36) PRIMARY KEY,
  category VARCHAR(80) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  photo MEDIUMBLOB,
  published BIGINT NOT NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  INDEX published_idx (published),
  FOREIGN KEY (category) REFERENCES categories(name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS article_extra_categories (
  article_id CHAR(36) NOT NULL,
  category VARCHAR(80) NOT NULL,
  PRIMARY KEY (article_id,category),
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE,
  FOREIGN KEY (category) REFERENCES categories(name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
