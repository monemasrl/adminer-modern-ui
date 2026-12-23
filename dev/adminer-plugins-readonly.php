<?php
// Copied to adminer-plugins.php next to Adminer. Plugins without configuration don't need this file.
return [new AdminerModernUi([
    'readOnly' => true,
    'hide' => ['lang', 'logout', 'server'],
    'badges' => [['Copy of <site>', 'preview']],
])];
