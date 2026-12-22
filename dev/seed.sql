CREATE TABLE wp_posts (ID bigint unsigned AUTO_INCREMENT PRIMARY KEY, post_author bigint unsigned NOT NULL DEFAULT 0, post_date datetime NOT NULL, post_title text NOT NULL, post_content longtext NOT NULL, post_status varchar(20) NOT NULL DEFAULT 'publish', post_name varchar(200) NOT NULL, post_parent bigint unsigned NULL, post_type varchar(20) NOT NULL DEFAULT 'post', KEY post_name(post_name), KEY type_status_date(post_type,post_status,post_date,ID));
INSERT INTO wp_posts(post_author,post_date,post_title,post_content,post_name,post_status,post_type) SELECT 1+seq%3, now() - interval seq hour, concat(elt(1+seq%4,'Seasonal menu ','Opening hours ','Book a table ','Our pizzas '),seq), repeat('<!-- wp:paragraph --><p>Sample content of the post</p>',4), concat('sample-post-',seq), if(seq%5=0,'draft','publish'), if(seq%4=0,'page','post') FROM seq_1_to_180;
CREATE TABLE wp_options (option_id bigint unsigned AUTO_INCREMENT PRIMARY KEY, option_name varchar(191) UNIQUE, option_value longtext NOT NULL, autoload varchar(20) NOT NULL DEFAULT 'yes');
INSERT INTO wp_options(option_name,option_value) VALUES('siteurl','https://example.com'),('home','https://example.com'),('blogname','Sample site'),('active_plugins','a:1:{i:0;s:19:"akismet/akismet.php";}');
CREATE TABLE wp_users (ID bigint unsigned AUTO_INCREMENT PRIMARY KEY, user_login varchar(60), user_email varchar(100)); INSERT INTO wp_users(user_login,user_email) VALUES('giulia','giulia@example.com'),('mario','mario@example.com');
CREATE TABLE wp_usermeta (umeta_id bigint unsigned AUTO_INCREMENT PRIMARY KEY, user_id bigint unsigned, meta_key varchar(255), meta_value longtext, KEY user_id(user_id));
CREATE TABLE wp_postmeta (meta_id bigint unsigned AUTO_INCREMENT PRIMARY KEY, post_id bigint unsigned, meta_key varchar(255), meta_value longtext, KEY post_id(post_id));
CREATE TABLE wp_terms (term_id bigint unsigned AUTO_INCREMENT PRIMARY KEY, name varchar(200), slug varchar(200));
CREATE TABLE wp_term_taxonomy (id bigint unsigned AUTO_INCREMENT PRIMARY KEY, taxonomy varchar(32));
CREATE TABLE wp_comments (comment_ID bigint unsigned AUTO_INCREMENT PRIMARY KEY, comment_post_ID bigint unsigned, comment_content text);
CREATE TABLE wp_links (link_id bigint unsigned AUTO_INCREMENT PRIMARY KEY, link_url varchar(255));
CREATE VIEW published_posts AS SELECT ID, post_title FROM wp_posts WHERE post_status='publish';
CREATE USER site_ro@'%' IDENTIFIED BY 'x'; GRANT SELECT, SHOW VIEW ON site.* TO site_ro@'%';
DELIMITER ;;
CREATE PROCEDURE count_posts() SELECT COUNT(*) FROM wp_posts;;
DELIMITER ;
CREATE EVENT cleanup ON SCHEDULE EVERY 1 DAY DO DELETE FROM wp_links WHERE link_id<0;

-- foreign keys, for the database schema
CREATE DATABASE shop; GRANT ALL ON shop.* TO site@'%'; USE shop;
CREATE TABLE customers (id int AUTO_INCREMENT PRIMARY KEY, name varchar(100) NOT NULL, email varchar(190), created_at datetime);
CREATE TABLE addresses (id int AUTO_INCREMENT PRIMARY KEY, customer_id int NOT NULL, street varchar(200), city varchar(100), FOREIGN KEY (customer_id) REFERENCES customers(id));
CREATE TABLE categories (id int AUTO_INCREMENT PRIMARY KEY, parent_id int, name varchar(100), FOREIGN KEY (parent_id) REFERENCES categories(id));
CREATE TABLE products (id int AUTO_INCREMENT PRIMARY KEY, category_id int, sku varchar(40), title varchar(200), price decimal(10,2), stock int, FOREIGN KEY (category_id) REFERENCES categories(id));
CREATE TABLE orders (id int AUTO_INCREMENT PRIMARY KEY, customer_id int NOT NULL, address_id int, status enum('new','paid','sent'), total decimal(10,2), created_at datetime, FOREIGN KEY (customer_id) REFERENCES customers(id), FOREIGN KEY (address_id) REFERENCES addresses(id));
CREATE TABLE order_items (order_id int, product_id int, quantity int, price decimal(10,2), PRIMARY KEY(order_id, product_id), FOREIGN KEY (order_id) REFERENCES orders(id), FOREIGN KEY (product_id) REFERENCES products(id));
CREATE TABLE settings (name varchar(100) PRIMARY KEY, value text);

-- network of WordPress sites: the second site has no users of its own
CREATE DATABASE blog; GRANT ALL ON blog.* TO site@'%'; USE blog;
CREATE TABLE wp_users (ID bigint unsigned PRIMARY KEY, user_login varchar(60), user_email varchar(100));
CREATE TABLE wp_usermeta (umeta_id bigint unsigned PRIMARY KEY, user_id bigint unsigned, meta_key varchar(255), meta_value longtext);
CREATE TABLE wp_options (option_id bigint unsigned PRIMARY KEY, option_name varchar(191), option_value longtext);
CREATE TABLE wp_posts (ID bigint unsigned PRIMARY KEY, post_author bigint unsigned, post_title text, post_parent bigint unsigned);
CREATE TABLE wp_postmeta (meta_id bigint unsigned PRIMARY KEY, post_id bigint unsigned, meta_key varchar(255), meta_value longtext);
CREATE TABLE wp_comments (comment_ID bigint unsigned PRIMARY KEY, comment_post_ID bigint unsigned, comment_content text, comment_parent bigint unsigned, user_id bigint unsigned);
CREATE TABLE wp_commentmeta (meta_id bigint unsigned PRIMARY KEY, comment_id bigint unsigned, meta_key varchar(255), meta_value longtext);
CREATE TABLE wp_terms (term_id bigint unsigned PRIMARY KEY, name varchar(200), slug varchar(200));
CREATE TABLE wp_term_taxonomy (term_taxonomy_id bigint unsigned PRIMARY KEY, term_id bigint unsigned, taxonomy varchar(32));
CREATE TABLE wp_term_relationships (object_id bigint unsigned, term_taxonomy_id bigint unsigned, PRIMARY KEY (object_id, term_taxonomy_id));
CREATE TABLE wp_form_entries (id bigint unsigned PRIMARY KEY, post_id bigint unsigned, FOREIGN KEY (post_id) REFERENCES wp_posts(ID));
CREATE TABLE wp_2_options (option_id bigint unsigned PRIMARY KEY, option_name varchar(191));
CREATE TABLE wp_2_posts (ID bigint unsigned PRIMARY KEY, post_author bigint unsigned, post_title text);
CREATE TABLE wp_2_postmeta (meta_id bigint unsigned PRIMARY KEY, post_id bigint unsigned);

-- no relations at all
CREATE DATABASE plain; GRANT ALL ON plain.* TO site@'%'; USE plain;
CREATE TABLE posts (id int PRIMARY KEY, post_id int); CREATE TABLE users (ID int PRIMARY KEY); CREATE TABLE notes (id int PRIMARY KEY, a text, b text, c text);
CREATE TABLE usermeta (id int PRIMARY KEY, user_id int);
