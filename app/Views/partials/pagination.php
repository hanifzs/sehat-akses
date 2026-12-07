<?php if ($pages > 1): ?>
<nav class="pagination" aria-label="Halaman hasil">
    <?php if ($page > 1): ?><a class="button secondary" href="<?= e(url($paginationPath, array_merge($filters ?? [], ['page' => $page - 1]))) ?>">← Sebelumnya</a><?php endif; ?>
    <span>Halaman <?= e($page) ?> dari <?= e($pages) ?></span>
    <?php if ($page < $pages): ?><a class="button secondary" href="<?= e(url($paginationPath, array_merge($filters ?? [], ['page' => $page + 1]))) ?>">Berikutnya →</a><?php endif; ?>
</nav>
<?php endif; ?>
