(module
  (func (export "checksum") (param $n i32) (result i32)
    (local $i i32) (local $sum i32)
    (if (i32.or (i32.lt_s (local.get $n) (i32.const 1))
                (i32.gt_s (local.get $n) (i32.const 256)))
      (then (return (i32.const -1))))
    (loop $next
      (local.set $sum (i32.add (local.get $sum) (i32.rem_u (local.get $i) (i32.const 17))))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br_if $next (i32.lt_s (local.get $i) (local.get $n))))
    (local.get $sum)))
