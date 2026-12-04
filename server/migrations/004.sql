CREATE TABLE market_listings (
 id INTEGER PRIMARY KEY, seller INTEGER NOT NULL REFERENCES users(id), category TEXT NOT NULL,
 title TEXT NOT NULL, city TEXT NOT NULL, description TEXT NOT NULL, price INTEGER NOT NULL CHECK(price>=0),
 close_at TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX market_listing_filter ON market_listings(active,category,city);
CREATE TABLE market_orders (
 id INTEGER PRIMARY KEY, listing_id INTEGER NOT NULL REFERENCES market_listings(id), buyer INTEGER NOT NULL REFERENCES users(id),
 project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
 title TEXT NOT NULL, category TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>=1),
 start TEXT NOT NULL DEFAULT '', finish TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '',
 amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0), status TEXT NOT NULL,
 settled_at TEXT, settlement_ref TEXT, expense_id INTEGER, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX market_order_availability ON market_orders(listing_id,status,start,finish);
CREATE INDEX market_order_buyer ON market_orders(buyer);
CREATE TABLE market_reviews (
 order_id INTEGER PRIMARY KEY REFERENCES market_orders(id), stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
 comment TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE project_activity (
 id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 actor_id INTEGER REFERENCES users(id), action TEXT NOT NULL, subject TEXT NOT NULL, record_id INTEGER,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX project_activity_recent ON project_activity(project_id,id DESC);
