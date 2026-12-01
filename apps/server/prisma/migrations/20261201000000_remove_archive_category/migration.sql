-- DropForeignKey
ALTER TABLE `Archive` DROP FOREIGN KEY `Archive_categoryId_fkey`;

-- DropIndex
DROP INDEX `Archive_categoryId_idx` ON `Archive`;

-- AlterTable
ALTER TABLE `Archive` DROP COLUMN `categoryId`;

-- DropTable
DROP TABLE `ArchiveCategory`;
